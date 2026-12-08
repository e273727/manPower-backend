import { Prisma } from '@prisma/client';
import { ROLES } from '../../config/constants';
import { badRequest, conflict, forbidden, notFound } from '../../errors/httpErrors';
import { writeAuditLog } from '../../lib/audit';
import { normalizePagination } from '../../lib/pagination';
import { prisma } from '../../lib/prisma';
import { RoleName } from '../../types/express';
import { isReservedSysAdminDesignation } from '../masters/masters.service';
import { employeeInclude, employeesRepository } from './employees.repository';
import {
  CreateEmployeeInput,
  CreateTransferInput,
  ExitEmployeeInput,
  ListEmployeesQuery,
  UpdateEmployeeInput,
  UpsertEmployeeSkillInput,
} from './employees.schema';

function toDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function validateDobAndDates(
  dobStr: string | null | undefined,
  joiningStr: string,
  status: 'ACTIVE' | 'RESIGNED' | 'TERMINATED',
  exitStr: string | null | undefined,
): void {
  const joining = toDateOnly(joiningStr);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  if (dobStr) {
    const dob = toDateOnly(dobStr);
    if (dob >= today) {
      throw badRequest( 'Date of birth must be in the past.');
    }
    if (dob >= joining) {
      throw badRequest( 'Date of birth must be strictly before joining date.');
    }
  }

  if (status === 'ACTIVE' && exitStr) {
    throw badRequest( 'Exit date must be empty while employee status is ACTIVE.');
  }
  if (status !== 'ACTIVE') {
    if (!exitStr) {
      throw badRequest( 'Exit date is required when status is RESIGNED or TERMINATED.');
    }
    const exit = toDateOnly(exitStr);
    if (exit < joining) {
      throw badRequest( 'Exit date cannot be before joining date.');
    }
  }
}

async function assertNoActiveManagedProjects(tx: Prisma.TransactionClient, employeeId: number): Promise<void> {
  const blockingProjects = await tx.projectMaster.findMany({
    where: {
      project_manager_id: employeeId,
      is_active: true,
      activity_status: { in: ['PLANNED', 'ACTIVE'] },
    },
    select: { project_code: true, project_name: true, activity_status: true },
  });

  if (blockingProjects.length > 0) {
    const codes = blockingProjects.map((p) => `${p.project_code} (${p.activity_status})`).join(', ');
    throw conflict(
      `Cannot process employee exit while managing PLANNED or ACTIVE project(s): ${codes}. Reassign project manager first.`,
    );
  }
}

const EXCLUDE_SUPER_ADMIN_EMPLOYEE: Prisma.EmployeeMasterWhereInput = {
  OR: [
    { userAccount: null },
    { userAccount: { role: { role_name: { not: ROLES.SUPER_ADMIN } } } },
  ],
};

async function assertEmployeeNotSuperAdminForHR(employeeId: number, callerRole: RoleName): Promise<void> {
  if (callerRole === ROLES.SUPER_ADMIN) return;
  const linked = await prisma.userManager.findUnique({
    where: { employee_id: employeeId },
    include: { role: { select: { role_name: true } } },
  });
  if (linked?.role.role_name === ROLES.SUPER_ADMIN) {
    throw notFound('Employee not found.');
  }
}

export async function listEmployees(query: ListEmployeesQuery, callerRole: RoleName) {
  const andFilters: Prisma.EmployeeMasterWhereInput[] = [];

  if (callerRole !== ROLES.SUPER_ADMIN) {
    andFilters.push(EXCLUDE_SUPER_ADMIN_EMPLOYEE);
  }

  if (query.unit_id !== undefined) andFilters.push({ unit_id: query.unit_id });
  if (query.designation_id !== undefined) andFilters.push({ designation_id: query.designation_id });
  if (query.activity_status !== undefined) {
    andFilters.push({ employee_activity_status: query.activity_status });
  }
  if (query.is_active !== undefined) andFilters.push({ is_active: query.is_active });

  if (query.search) {
    andFilters.push({
      OR: [
        { employee_code: { contains: query.search, mode: 'insensitive' } },
        { employee_name: { contains: query.search, mode: 'insensitive' } },
        { employee_email: { contains: query.search, mode: 'insensitive' } },
      ],
    });
  }

  const where: Prisma.EmployeeMasterWhereInput = andFilters.length > 0 ? { AND: andFilters } : {};

  const { page, pageSize, skip } = normalizePagination(query.page, query.pageSize);
  const [items, total] = await employeesRepository.findMany(where, skip, pageSize);

  return { items, total, page, pageSize };
}

export async function listEmployeeOptions(callerRole: RoleName) {
  return prisma.employeeMaster.findMany({
    where: {
      is_active: true,
      employee_activity_status: 'ACTIVE',
      ...(callerRole !== ROLES.SUPER_ADMIN ? EXCLUDE_SUPER_ADMIN_EMPLOYEE : {}),
    },
    select: {
      employee_id: true,
      employee_code: true,
      employee_name: true,
      designation: { select: { designation_name: true } },
    },
    orderBy: { employee_name: 'asc' },
  });
}

export async function listApproverUsers(callerRole: RoleName) {
  return prisma.userManager.findMany({
    where: {
      is_active: true,
      ...(callerRole !== ROLES.SUPER_ADMIN
        ? { role: { role_name: { not: ROLES.SUPER_ADMIN } } }
        : {}),
    },
    select: {
      user_id: true,
      username: true,
      employee: { select: { employee_name: true, employee_code: true } },
      role: { select: { role_name: true } },
    },
    orderBy: { user_id: 'asc' },
  });
}

export async function getEmployeeById(employeeId: number, callerRole: RoleName) {
  await assertEmployeeNotSuperAdminForHR(employeeId, callerRole);
  const employee = await employeesRepository.findDetailById(employeeId);

  if (!employee) {
    throw notFound( 'Employee not found.');
  }

  return employee;
}

export async function createEmployee(
  input: CreateEmployeeInput,
  actorUserId: number,
  callerRole: RoleName,
  ipAddress?: string,
) {
  validateDobAndDates(input.employee_dob, input.employee_joining_date, 'ACTIVE', null);

  const [dupCode, dupEmail, designation, unit] = await Promise.all([
    prisma.employeeMaster.findFirst({ where: { employee_code: { equals: input.employee_code, mode: 'insensitive' } } }),
    prisma.employeeMaster.findFirst({ where: { employee_email: { equals: input.employee_email, mode: 'insensitive' } } }),
    prisma.designationMaster.findUnique({ where: { designation_id: input.designation_id } }),
    prisma.unitMaster.findUnique({ where: { unit_id: input.unit_id } }),
  ]);

  if (dupCode) throw conflict( 'Employee code already exists.');
  if (dupEmail) throw conflict( 'Employee email already exists.');
  if (!designation || !designation.is_active) throw badRequest( 'Selected designation is invalid or inactive.');
  if (callerRole !== ROLES.SUPER_ADMIN && isReservedSysAdminDesignation(designation.designation_name)) {
    throw forbidden('You are not permitted to assign the System Administrator designation.');
  }
  if (!unit || !unit.is_active) throw badRequest( 'Selected unit is invalid or inactive.');

  return prisma.$transaction(async (tx) => {
    const created = await tx.employeeMaster.create({
      data: {
        employee_code: input.employee_code,
        employee_name: input.employee_name,
        employee_email: input.employee_email,
        employee_higher_education: input.employee_higher_education || null,
        employee_telephone: input.employee_telephone || null,
        employee_dob: input.employee_dob ? toDateOnly(input.employee_dob) : null,
        designation_id: input.designation_id,
        unit_id: input.unit_id,
        employee_joining_date: toDateOnly(input.employee_joining_date),
        employee_activity_status: 'ACTIVE',
        exit_date: null,
        is_active: true,
        created_by: actorUserId,
        updated_by: actorUserId,
      },
      include: employeeInclude,
    });

    await writeAuditLog(tx, {
      tableName: 'employee_master',
      recordId: created.employee_id,
      actionType: 'INSERT',
      oldValues: null,
      newValues: {
        employee_id: created.employee_id,
        employee_code: created.employee_code,
        employee_name: created.employee_name,
        employee_email: created.employee_email,
        designation_id: created.designation_id,
        unit_id: created.unit_id,
        employee_joining_date: created.employee_joining_date,
        employee_activity_status: created.employee_activity_status,
      },
      changedBy: actorUserId,
      ipAddress,
    });

    const initialTransfer = await tx.employeeTransferHistory.create({
      data: {
        employee_id: created.employee_id,
        from_unit_id: null,
        to_unit_id: created.unit_id,
        from_designation_id: null,
        to_designation_id: created.designation_id,
        effective_date: created.employee_joining_date,
        transfer_reason: 'Initial onboarding',
        approved_by: actorUserId,
        created_by: actorUserId,
      },
    });

    await writeAuditLog(tx, {
      tableName: 'employee_transfer_history',
      recordId: initialTransfer.transfer_id,
      actionType: 'INSERT',
      oldValues: null,
      newValues: initialTransfer as unknown as Record<string, unknown>,
      changedBy: actorUserId,
      ipAddress,
    });

    return created;
  });
}

export async function updateEmployee(
  employeeId: number,
  input: UpdateEmployeeInput,
  actorUserId: number,
  callerRole: RoleName,
  ipAddress?: string,
) {
  await assertEmployeeNotSuperAdminForHR(employeeId, callerRole);
  validateDobAndDates(
    input.employee_dob,
    input.employee_joining_date,
    input.employee_activity_status,
    input.exit_date,
  );

  const [existing, dupCode, dupEmail, designation, unit] = await Promise.all([
    prisma.employeeMaster.findUnique({ where: { employee_id: employeeId } }),
    prisma.employeeMaster.findFirst({
      where: { employee_id: { not: employeeId }, employee_code: { equals: input.employee_code, mode: 'insensitive' } },
    }),
    prisma.employeeMaster.findFirst({
      where: { employee_id: { not: employeeId }, employee_email: { equals: input.employee_email, mode: 'insensitive' } },
    }),
    prisma.designationMaster.findUnique({ where: { designation_id: input.designation_id } }),
    prisma.unitMaster.findUnique({ where: { unit_id: input.unit_id } }),
  ]);

  if (!existing) throw notFound( 'Employee not found.');
  if (dupCode) throw conflict( 'Employee code already exists.');
  if (dupEmail) throw conflict( 'Employee email already exists.');
  if (!designation || !designation.is_active) throw badRequest( 'Selected designation is invalid or inactive.');
  if (callerRole !== ROLES.SUPER_ADMIN && isReservedSysAdminDesignation(designation.designation_name)) {
    throw forbidden('You are not permitted to assign the System Administrator designation.');
  }
  if (!unit || !unit.is_active) throw badRequest( 'Selected unit is invalid or inactive.');

  const isExit = input.employee_activity_status === 'RESIGNED' || input.employee_activity_status === 'TERMINATED';

  return prisma.$transaction(async (tx) => {
    if (isExit) {
      await assertNoActiveManagedProjects(tx, employeeId);
    }

    const updated = await tx.employeeMaster.update({
      where: { employee_id: employeeId },
      data: {
        employee_code: input.employee_code,
        employee_name: input.employee_name,
        employee_email: input.employee_email,
        employee_higher_education: input.employee_higher_education || null,
        employee_telephone: input.employee_telephone || null,
        employee_dob: input.employee_dob ? toDateOnly(input.employee_dob) : null,
        designation_id: input.designation_id,
        unit_id: input.unit_id,
        employee_joining_date: toDateOnly(input.employee_joining_date),
        employee_activity_status: input.employee_activity_status,
        exit_date: isExit && input.exit_date ? toDateOnly(input.exit_date) : null,
        is_active: !isExit,
        updated_by: actorUserId,
      },
      include: employeeInclude,
    });

    await writeAuditLog(tx, {
      tableName: 'employee_master',
      recordId: employeeId,
      actionType: isExit ? 'SOFT_DELETE' : 'UPDATE',
      oldValues: {
        employee_code: existing.employee_code,
        employee_name: existing.employee_name,
        employee_email: existing.employee_email,
        designation_id: existing.designation_id,
        unit_id: existing.unit_id,
        employee_activity_status: existing.employee_activity_status,
        exit_date: existing.exit_date,
        is_active: existing.is_active,
      },
      newValues: {
        employee_code: updated.employee_code,
        employee_name: updated.employee_name,
        employee_email: updated.employee_email,
        designation_id: updated.designation_id,
        unit_id: updated.unit_id,
        employee_activity_status: updated.employee_activity_status,
        exit_date: updated.exit_date,
        is_active: updated.is_active,
      },
      changedBy: actorUserId,
      ipAddress,
    });

    if (isExit) {
      const linkedUser = await tx.userManager.findUnique({ where: { employee_id: employeeId } });
      if (linkedUser && linkedUser.is_active) {
        await tx.userManager.update({
          where: { user_id: linkedUser.user_id },
          data: { is_active: false, updated_by: actorUserId },
        });
        await writeAuditLog(tx, {
          tableName: 'user_manager',
          recordId: linkedUser.user_id,
          actionType: 'SOFT_DELETE',
          oldValues: { is_active: true },
          newValues: { is_active: false, reason: `Employee ${input.employee_activity_status}` },
          changedBy: actorUserId,
          ipAddress,
        });
      }
    }

    return updated;
  });
}

export async function toggleEmployeeActive(
  employeeId: number,
  isActive: boolean,
  actorUserId: number,
  callerRole: RoleName,
  ipAddress?: string,
) {
  await assertEmployeeNotSuperAdminForHR(employeeId, callerRole);
  const existing = await prisma.employeeMaster.findUnique({ where: { employee_id: employeeId } });
  if (!existing) throw notFound('Employee not found.');

  return prisma.$transaction(async (tx) => {
    if (!isActive) {
      await assertNoActiveManagedProjects(tx, employeeId);
    }

    const updated = await tx.employeeMaster.update({
      where: { employee_id: employeeId },
      data: { is_active: isActive, updated_by: actorUserId },
      include: employeeInclude,
    });

    await writeAuditLog(tx, {
      tableName: 'employee_master',
      recordId: employeeId,
      actionType: isActive ? 'UPDATE' : 'SOFT_DELETE',
      oldValues: { is_active: existing.is_active },
      newValues: { is_active: updated.is_active },
      changedBy: actorUserId,
      ipAddress,
    });

    return updated;
  });
}

export async function processEmployeeExit(
  employeeId: number,
  input: ExitEmployeeInput,
  actorUserId: number,
  callerRole: RoleName,
  ipAddress?: string,
) {
  await assertEmployeeNotSuperAdminForHR(employeeId, callerRole);
  const existing = await prisma.employeeMaster.findUnique({ where: { employee_id: employeeId } });
  if (!existing) throw notFound( 'Employee not found.');

  const exitDate = toDateOnly(input.exit_date);
  if (exitDate < existing.employee_joining_date) {
    throw badRequest( 'Exit date cannot be before joining date.');
  }

  return prisma.$transaction(async (tx) => {
    await assertNoActiveManagedProjects(tx, employeeId);

    const updated = await tx.employeeMaster.update({
      where: { employee_id: employeeId },
      data: {
        employee_activity_status: input.employee_activity_status,
        exit_date: exitDate,
        is_active: false,
        updated_by: actorUserId,
      },
      include: employeeInclude,
    });

    await writeAuditLog(tx, {
      tableName: 'employee_master',
      recordId: employeeId,
      actionType: 'SOFT_DELETE',
      oldValues: {
        employee_activity_status: existing.employee_activity_status,
        exit_date: existing.exit_date,
        is_active: existing.is_active,
      },
      newValues: {
        employee_activity_status: updated.employee_activity_status,
        exit_date: updated.exit_date,
        is_active: updated.is_active,
      },
      changedBy: actorUserId,
      ipAddress,
    });

    const linkedUser = await tx.userManager.findUnique({ where: { employee_id: employeeId } });
    if (linkedUser && linkedUser.is_active) {
      await tx.userManager.update({
        where: { user_id: linkedUser.user_id },
        data: { is_active: false, updated_by: actorUserId },
      });
      await writeAuditLog(tx, {
        tableName: 'user_manager',
        recordId: linkedUser.user_id,
        actionType: 'SOFT_DELETE',
        oldValues: { is_active: true },
        newValues: { is_active: false, reason: `Employee ${input.employee_activity_status}` },
        changedBy: actorUserId,
        ipAddress,
      });
    }

    return updated;
  });
}

export async function upsertEmployeeSkill(
  employeeId: number,
  input: UpsertEmployeeSkillInput,
  actorUserId: number,
  callerRole: RoleName,
  ipAddress?: string,
) {
  await assertEmployeeNotSuperAdminForHR(employeeId, callerRole);
  const [employee, skill] = await Promise.all([
    prisma.employeeMaster.findUnique({ where: { employee_id: employeeId } }),
    prisma.skillMaster.findUnique({ where: { skill_id: input.skill_id } }),
  ]);

  if (!employee) throw notFound( 'Employee not found.');
  if (!skill || !skill.is_active) throw badRequest( 'Selected skill is invalid or inactive.');

  return prisma.$transaction(async (tx) => {
    const existing = await tx.employeeSkillBridgeTable.findUnique({
      where: { employee_id_skill_id: { employee_id: employeeId, skill_id: input.skill_id } },
    });

    const saved = await tx.employeeSkillBridgeTable.upsert({
      where: { employee_id_skill_id: { employee_id: employeeId, skill_id: input.skill_id } },
      update: {
        year_of_experience: input.year_of_experience,
        is_active: true,
        updated_by: actorUserId,
      },
      create: {
        employee_id: employeeId,
        skill_id: input.skill_id,
        year_of_experience: input.year_of_experience,
        is_active: true,
        updated_by: actorUserId,
      },
      include: { skill: { select: { skill_id: true, skill_name: true } } },
    });

    await writeAuditLog(tx, {
      tableName: 'employee_skill_bridge_table',
      recordId: employeeId,
      actionType: existing ? 'UPDATE' : 'INSERT',
      oldValues: existing
        ? {
            employee_id: existing.employee_id,
            skill_id: existing.skill_id,
            year_of_experience: existing.year_of_experience.toString(),
            is_active: existing.is_active,
          }
        : null,
      newValues: {
        employee_id: saved.employee_id,
        skill_id: saved.skill_id,
        year_of_experience: saved.year_of_experience.toString(),
        is_active: saved.is_active,
      },
      changedBy: actorUserId,
      ipAddress,
    });

    return saved;
  });
}

export async function toggleEmployeeSkillStatus(
  employeeId: number,
  skillId: number,
  isActive: boolean,
  actorUserId: number,
  callerRole: RoleName,
  ipAddress?: string,
) {
  await assertEmployeeNotSuperAdminForHR(employeeId, callerRole);
  const existing = await prisma.employeeSkillBridgeTable.findUnique({
    where: { employee_id_skill_id: { employee_id: employeeId, skill_id: skillId } },
  });
  if (!existing) throw notFound( 'Employee skill mapping not found.');

  return prisma.$transaction(async (tx) => {
    const updated = await tx.employeeSkillBridgeTable.update({
      where: { employee_id_skill_id: { employee_id: employeeId, skill_id: skillId } },
      data: { is_active: isActive, updated_by: actorUserId },
      include: { skill: { select: { skill_id: true, skill_name: true } } },
    });

    await writeAuditLog(tx, {
      tableName: 'employee_skill_bridge_table',
      recordId: employeeId,
      actionType: isActive ? 'UPDATE' : 'SOFT_DELETE',
      oldValues: {
        employee_id: employeeId,
        skill_id: skillId,
        is_active: existing.is_active,
      },
      newValues: {
        employee_id: employeeId,
        skill_id: skillId,
        is_active: updated.is_active,
      },
      changedBy: actorUserId,
      ipAddress,
    });

    return updated;
  });
}

export async function recordEmployeeTransfer(
  employeeId: number,
  input: CreateTransferInput,
  actorUserId: number,
  callerRole: RoleName,
  ipAddress?: string,
) {
  await assertEmployeeNotSuperAdminForHR(employeeId, callerRole);
  const [employee, toUnit, toDesignation, approver] = await Promise.all([
    prisma.employeeMaster.findUnique({ where: { employee_id: employeeId } }),
    prisma.unitMaster.findUnique({ where: { unit_id: input.to_unit_id } }),
    prisma.designationMaster.findUnique({ where: { designation_id: input.to_designation_id } }),
    prisma.userManager.findUnique({
      where: { user_id: input.approved_by },
      include: { role: { select: { role_name: true } } },
    }),
  ]);

  if (!employee || !employee.is_active) throw notFound( 'Active employee not found.');
  if (!toUnit || !toUnit.is_active) throw badRequest( 'Target unit is invalid or inactive.');
  if (!toDesignation || !toDesignation.is_active) throw badRequest( 'Target designation is invalid or inactive.');
  if (callerRole !== ROLES.SUPER_ADMIN && isReservedSysAdminDesignation(toDesignation.designation_name)) {
    throw forbidden('You are not permitted to assign the System Administrator designation.');
  }
  if (!approver || !approver.is_active) throw badRequest( 'Approver user is invalid or inactive.');
  if (callerRole !== ROLES.SUPER_ADMIN && approver.role.role_name === ROLES.SUPER_ADMIN) {
    throw forbidden('Super Admin cannot be selected.');
  }

  if (employee.unit_id === input.to_unit_id && employee.designation_id === input.to_designation_id) {
    throw badRequest( 'Transfer must change either the unit or the designation.');
  }

  return prisma.$transaction(async (tx) => {
    const transfer = await tx.employeeTransferHistory.create({
      data: {
        employee_id: employeeId,
        from_unit_id: employee.unit_id,
        to_unit_id: input.to_unit_id,
        from_designation_id: employee.designation_id,
        to_designation_id: input.to_designation_id,
        effective_date: toDateOnly(input.effective_date),
        transfer_reason: input.transfer_reason || null,
        approved_by: input.approved_by,
        created_by: actorUserId,
      },
      include: {
        fromUnit: { select: { unit_id: true, unit_name: true } },
        toUnit: { select: { unit_id: true, unit_name: true } },
        fromDesignation: { select: { designation_id: true, designation_name: true } },
        toDesignation: { select: { designation_id: true, designation_name: true } },
        approvedByUser: {
          select: {
            user_id: true,
            username: true,
            employee: { select: { employee_name: true } },
          },
        },
      },
    });

    await tx.employeeMaster.update({
      where: { employee_id: employeeId },
      data: {
        unit_id: input.to_unit_id,
        designation_id: input.to_designation_id,
        updated_by: actorUserId,
      },
    });

    await writeAuditLog(tx, {
      tableName: 'employee_transfer_history',
      recordId: transfer.transfer_id,
      actionType: 'INSERT',
      oldValues: null,
      newValues: {
        transfer_id: transfer.transfer_id,
        employee_id: transfer.employee_id,
        from_unit_id: transfer.from_unit_id,
        to_unit_id: transfer.to_unit_id,
        from_designation_id: transfer.from_designation_id,
        to_designation_id: transfer.to_designation_id,
        effective_date: transfer.effective_date,
        approved_by: transfer.approved_by,
      },
      changedBy: actorUserId,
      ipAddress,
    });

    await writeAuditLog(tx, {
      tableName: 'employee_master',
      recordId: employeeId,
      actionType: 'UPDATE',
      oldValues: { unit_id: employee.unit_id, designation_id: employee.designation_id },
      newValues: { unit_id: input.to_unit_id, designation_id: input.to_designation_id },
      changedBy: actorUserId,
      ipAddress,
    });

    return transfer;
  });
}
