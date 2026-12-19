import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import { PROJECT_INCHARGE_DESIGNATION_NAMES, ROLES } from '../../config/constants';
import { badRequest, conflict, forbidden, notFound } from '../../errors/httpErrors';
import { writeAuditLog } from '../../lib/audit';
import { normalizePagination } from '../../lib/pagination';
import { prisma } from '../../lib/prisma';
import { AuthUser, RoleName } from '../../types/express';
import { projectInclude, projectsRepository } from './projects.repository';
import { CreateProjectInput, ListProjectsQuery, UpdateProjectInput } from './projects.schema';

function toDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function validateProjectDates(startStr: string, endStr: string | null | undefined): void {
  if (endStr) {
    const start = toDateOnly(startStr);
    const end = toDateOnly(endStr);
    if (end <= start) {
      throw badRequest( 'Project ending date must be strictly after starting date.');
    }
  }
}

function deriveInitialProjectStatus(startingDateStr: string): 'PLANNED' | 'ACTIVE' {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  return toDateOnly(startingDateStr) > today ? 'PLANNED' : 'ACTIVE';
}

async function assertEligibleProjectIncharge(managerId: number): Promise<void> {
  const manager = await prisma.employeeMaster.findUnique({
    where: { employee_id: managerId },
    select: {
      is_active: true,
      employee_activity_status: true,
      designation: { select: { designation_name: true } },
      userAccount: { select: { role: { select: { role_name: true } } } },
    },
  });

  const normalizedDesig = manager?.designation.designation_name.trim().toLowerCase() ?? '';
  const hasAllowedDesignation = PROJECT_INCHARGE_DESIGNATION_NAMES.some(
    (name) => name.toLowerCase() === normalizedDesig,
  );
  const hasPmRole = manager?.userAccount?.role.role_name === ROLES.PROJECT_MANAGER;

  if (
    !manager ||
    !manager.is_active ||
    manager.employee_activity_status !== 'ACTIVE' ||
    (!hasAllowedDesignation && !hasPmRole)
  ) {
    throw badRequest('Selected Project Incharge must be an active Project Manager / Project Incharge.');
  }
}

function stripProjectCodeForRole<T extends { project_code?: string }>(
  project: T,
  roleName: RoleName,
): Omit<T, 'project_code'> & { project_code?: string } {
  if (roleName === ROLES.SUPER_ADMIN) {
    return project;
  }
  const { project_code: _hidden, ...rest } = project;
  return rest;
}

async function generateNextProjectCode(
  tx: Prisma.TransactionClient,
  projectId: number,
): Promise<string> {
  let seq = projectId;
  for (let attempt = 0; attempt < 50; attempt++) {
    const candidate = `PRJ-${String(seq).padStart(4, '0')}`;
    const existing = await tx.projectMaster.findFirst({
      where: { project_code: { equals: candidate, mode: 'insensitive' } },
      select: { project_id: true },
    });
    if (!existing) {
      return candidate;
    }
    seq += 1;
  }
  return `PRJ-${projectId}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`;
}

export async function listProjects(query: ListProjectsQuery, user: AuthUser) {
  const where: Prisma.ProjectMasterWhereInput = {};

  if (user.role_name === 'Project Manager') {
    where.project_manager_id = user.employee_id;
  }

  if (query.activity_status !== undefined) where.activity_status = query.activity_status;
  if (query.is_active !== undefined) where.is_active = query.is_active;

  if (query.search) {
    where.OR = [
      ...(user.role_name === ROLES.SUPER_ADMIN
        ? [{ project_code: { contains: query.search, mode: 'insensitive' as const } }]
        : []),
      { project_name: { contains: query.search, mode: 'insensitive' } },
      { project_funded_by: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const skip = (query.page - 1) * query.pageSize;
  const [items, total] = await Promise.all([
    prisma.projectMaster.findMany({
      where,
      include: projectInclude,
      orderBy: { project_id: 'desc' },
      skip,
      take: query.pageSize,
    }),
    prisma.projectMaster.count({ where }),
  ]);

  return {
    items: items.map((item) => stripProjectCodeForRole(item, user.role_name)),
    total,
    page: query.page,
    pageSize: query.pageSize,
  };
}

export async function getProjectById(projectId: number, user: AuthUser) {
  const project = await prisma.projectMaster.findUnique({
    where: { project_id: projectId },
    include: projectInclude,
  });
  if (!project) {
    throw notFound( 'Project not found.');
  }
  if (user.role_name === 'Project Manager' && project.project_manager_id !== user.employee_id) {
    throw forbidden( 'You can only view projects assigned to you.');
  }
  return stripProjectCodeForRole(project, user.role_name);
}

export async function createProject(input: CreateProjectInput, user: AuthUser, ipAddress?: string) {
  if (user.role_name !== 'HR Manager') {
    throw forbidden('Only HR Manager can create projects.');
  }
  validateProjectDates(input.project_starting_date, input.project_ending_date);

  const managerId = input.project_manager_id;

  const dupName = await prisma.projectMaster.findFirst({
    where: { project_name: { equals: input.project_name, mode: 'insensitive' } },
  });

  if (dupName) throw conflict( 'Project name already exists.');
  await assertEligibleProjectIncharge(managerId);

  const initialStatus =
    input.activity_status ?? deriveInitialProjectStatus(input.project_starting_date);

  const createdProject = await prisma.$transaction(async (tx) => {
    const tempCode = `__TMP_${crypto.randomUUID().slice(0, 16)}`;
    const inserted = await tx.projectMaster.create({
      data: {
        project_code: tempCode,
        project_name: input.project_name,
        project_description: input.project_description || null,
        project_funded_by: input.project_funded_by || null,
        project_fund_allocated:
          input.project_fund_allocated !== null && input.project_fund_allocated !== undefined
            ? input.project_fund_allocated
            : null,
        project_starting_date: toDateOnly(input.project_starting_date),
        project_ending_date: input.project_ending_date ? toDateOnly(input.project_ending_date) : null,
        activity_status: initialStatus,
        project_manager_id: managerId,
        is_active: true,
        created_by: user.user_id,
        updated_by: user.user_id,
      },
      select: { project_id: true },
    });

    const generatedCode = await generateNextProjectCode(tx, inserted.project_id);
    const created = await tx.projectMaster.update({
      where: { project_id: inserted.project_id },
      data: { project_code: generatedCode },
      include: projectInclude,
    });

    await writeAuditLog(tx, {
      tableName: 'project_master',
      recordId: created.project_id,
      actionType: 'INSERT',
      oldValues: null,
      newValues: {
        project_id: created.project_id,
        project_code: created.project_code,
        project_name: created.project_name,
        activity_status: created.activity_status,
        project_manager_id: created.project_manager_id,
        project_starting_date: created.project_starting_date,
        project_ending_date: created.project_ending_date,
      },
      changedBy: user.user_id,
      ipAddress,
    });

    return created;
  });

  return stripProjectCodeForRole(createdProject, user.role_name);
}

export async function updateProject(
  projectId: number,
  input: UpdateProjectInput,
  user: AuthUser,
  ipAddress?: string,
) {
  if (user.role_name !== 'HR Manager') {
    throw forbidden('Only HR Manager can edit projects.');
  }
  validateProjectDates(input.project_starting_date, input.project_ending_date);

  const existing = await prisma.projectMaster.findUnique({ where: { project_id: projectId } });
  if (!existing) throw notFound( 'Project not found.');

  const managerId = input.project_manager_id;

  const dupName = await prisma.projectMaster.findFirst({
    where: { project_id: { not: projectId }, project_name: { equals: input.project_name, mode: 'insensitive' } },
  });

  if (dupName) throw conflict( 'Project name already exists.');
  await assertEligibleProjectIncharge(managerId);

  const updatedProject = await prisma.$transaction(async (tx) => {
    const updated = await tx.projectMaster.update({
      where: { project_id: projectId },
      data: {
        project_name: input.project_name,
        project_description: input.project_description || null,
        project_funded_by: input.project_funded_by || null,
        project_fund_allocated:
          input.project_fund_allocated !== null && input.project_fund_allocated !== undefined
            ? input.project_fund_allocated
            : null,
        project_starting_date: toDateOnly(input.project_starting_date),
        project_ending_date: input.project_ending_date ? toDateOnly(input.project_ending_date) : null,
        activity_status: input.activity_status,
        project_manager_id: managerId,
        updated_by: user.user_id,
      },
      include: projectInclude,
    });

    await writeAuditLog(tx, {
      tableName: 'project_master',
      recordId: projectId,
      actionType: 'UPDATE',
      oldValues: {
        project_code: existing.project_code,
        project_name: existing.project_name,
        activity_status: existing.activity_status,
        project_manager_id: existing.project_manager_id,
        project_starting_date: existing.project_starting_date,
        project_ending_date: existing.project_ending_date,
      },
      newValues: {
        project_code: updated.project_code,
        project_name: updated.project_name,
        activity_status: updated.activity_status,
        project_manager_id: updated.project_manager_id,
        project_starting_date: updated.project_starting_date,
        project_ending_date: updated.project_ending_date,
      },
      changedBy: user.user_id,
      ipAddress,
    });

    return updated;
  });

  return stripProjectCodeForRole(updatedProject, user.role_name);
}

export async function assignProjectManager(
  projectId: number,
  projectManagerId: number,
  user: AuthUser,
  ipAddress?: string,
) {
  if (user.role_name !== 'HR Manager') {
    throw forbidden('Only HR Manager can assign a Project Incharge.');
  }

  const existing = await prisma.projectMaster.findUnique({ where: { project_id: projectId } });

  if (!existing || !existing.is_active) {
    throw notFound('Active project not found.');
  }
  await assertEligibleProjectIncharge(projectManagerId);

  const updatedProject = await prisma.$transaction(async (tx) => {
    const updated = await tx.projectMaster.update({
      where: { project_id: projectId },
      data: {
        project_manager_id: projectManagerId,
        updated_by: user.user_id,
      },
      include: projectInclude,
    });

    await writeAuditLog(tx, {
      tableName: 'project_master',
      recordId: projectId,
      actionType: 'UPDATE',
      oldValues: { project_manager_id: existing.project_manager_id },
      newValues: { project_manager_id: updated.project_manager_id },
      changedBy: user.user_id,
      ipAddress,
    });

    return updated;
  });

  return stripProjectCodeForRole(updatedProject, user.role_name);
}

export async function toggleProjectActive(
  projectId: number,
  isActive: boolean,
  user: AuthUser,
  ipAddress?: string,
) {
  if (user.role_name !== 'Super Admin') {
    throw forbidden('Only Super Admin can archive or restore projects.');
  }

  const existing = await prisma.projectMaster.findUnique({ where: { project_id: projectId } });
  if (!existing) throw notFound('Project not found.');

  const updatedProject = await prisma.$transaction(async (tx) => {
    const updated = await tx.projectMaster.update({
      where: { project_id: projectId },
      data: { is_active: isActive, updated_by: user.user_id },
      include: projectInclude,
    });

    await writeAuditLog(tx, {
      tableName: 'project_master',
      recordId: projectId,
      actionType: isActive ? 'UPDATE' : 'SOFT_DELETE',
      oldValues: { is_active: existing.is_active },
      newValues: { is_active: updated.is_active },
      changedBy: user.user_id,
      ipAddress,
    });

    return updated;
  });

  return stripProjectCodeForRole(updatedProject, user.role_name);
}
