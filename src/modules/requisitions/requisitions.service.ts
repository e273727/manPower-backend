import { Prisma } from '@prisma/client';
import { ROLES } from '../../config/constants';
import { badRequest, forbidden, notFound } from '../../errors/httpErrors';
import { writeAuditLog } from '../../lib/audit';
import { normalizePagination } from '../../lib/pagination';
import { prisma } from '../../lib/prisma';
import { AuthUser } from '../../types/express';
import { isReservedSysAdminDesignation } from '../masters/masters.service';
import {
  requisitionInclude,
  requisitionsRepository,
  serializeRequisition,
} from './requisitions.repository';
import {
  CreateRequisitionInput,
  DecideRequisitionInput,
  ListRequisitionsQuery,
  UpdateRequisitionInput,
} from './requisitions.schema';

type TxClient = Prisma.TransactionClient;

function toDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function validateRequisitionDates(
  requiredFromStr: string,
  requiredToStr: string | null | undefined,
  projectStart: Date,
  projectEnd: Date | null,
): void {
  const requiredFrom = toDateOnly(requiredFromStr);
  const requiredTo = requiredToStr ? toDateOnly(requiredToStr) : null;

  if (requiredTo && requiredTo < requiredFrom) {
    throw badRequest('Required to date cannot be before required from date.');
  }

  if (requiredFrom < projectStart) {
    throw badRequest('Required from date must be on or after the project starting date.');
  }

  if (projectEnd) {
    if (requiredFrom > projectEnd) {
      throw badRequest('Required from date cannot be after the project ending date.');
    }
    if (requiredTo && requiredTo > projectEnd) {
      throw badRequest('Required to date cannot be after the project ending date.');
    }
  }
}

export async function createRequisitionInTx(
  tx: TxClient,
  input: CreateRequisitionInput,
  user: AuthUser,
  ipAddress?: string,
) {
  const [project, designation, skill] = await Promise.all([
    tx.projectMaster.findUnique({ where: { project_id: input.project_id } }),
    tx.designationMaster.findUnique({ where: { designation_id: input.designation_id } }),
    tx.skillMaster.findUnique({ where: { skill_id: input.skill_id } }),
  ]);

  if (!project || !project.is_active) {
    throw badRequest('Selected project must exist and be active.');
  }

  if (user.role_name === ROLES.PROJECT_MANAGER && project.project_manager_id !== user.employee_id) {
    throw forbidden('You can only create requisitions for projects assigned to you.');
  }

  if (!designation || !designation.is_active) {
    throw badRequest('Selected designation must be active.');
  }
  if (user.role_name !== ROLES.SUPER_ADMIN && isReservedSysAdminDesignation(designation.designation_name)) {
    throw forbidden('You are not permitted to assign the System Administrator designation.');
  }

  if (!skill || !skill.is_active) {
    throw badRequest('Selected skill must be active.');
  }

  if (input.headcount < 1) {
    throw badRequest('Headcount must be at least 1.');
  }

  validateRequisitionDates(
    input.required_from,
    input.required_to,
    project.project_starting_date,
    project.project_ending_date,
  );

  const created = await tx.manpowerRequisition.create({
    data: {
      project_id: input.project_id,
      requested_by: user.user_id,
      requisition_type: input.requisition_type,
      designation_id: input.designation_id,
      skill_id: input.skill_id,
      headcount: input.headcount,
      required_from: toDateOnly(input.required_from),
      required_to: input.required_to ? toDateOnly(input.required_to) : null,
      requisition_status: 'PENDING_APPROVAL',
      is_active: true,
      created_by: user.user_id,
      updated_by: user.user_id,
    },
  });

  await writeAuditLog(tx, {
    tableName: 'manpower_requisition',
    recordId: created.requisition_id,
    actionType: 'INSERT',
    oldValues: null,
    newValues: {
      requisition_id: created.requisition_id,
      project_id: created.project_id,
      requested_by: created.requested_by,
      requisition_type: created.requisition_type,
      designation_id: created.designation_id,
      skill_id: created.skill_id,
      headcount: created.headcount,
      required_from: created.required_from,
      required_to: created.required_to,
      requisition_status: created.requisition_status,
    },
    changedBy: user.user_id,
    ipAddress,
  });

  const approval = await tx.requisitionApproval.create({
    data: {
      requisition_id: created.requisition_id,
      approval_level: 1,
      approver_id: null,
      decision: 'PENDING',
      comments: null,
      decided_at: null,
      is_active: true,
      updated_by: user.user_id,
    },
  });

  await writeAuditLog(tx, {
    tableName: 'requisition_approval',
    recordId: approval.approval_id,
    actionType: 'INSERT',
    oldValues: null,
    newValues: {
      approval_id: approval.approval_id,
      requisition_id: approval.requisition_id,
      approval_level: approval.approval_level,
      decision: approval.decision,
    },
    changedBy: user.user_id,
    ipAddress,
  });

  const hydrated = await tx.manpowerRequisition.findUniqueOrThrow({
    where: { requisition_id: created.requisition_id },
    include: requisitionInclude,
  });

  return serializeRequisition(hydrated);
}

export async function createRequisition(
  input: CreateRequisitionInput,
  user: AuthUser,
  ipAddress?: string,
) {
  return prisma.$transaction((tx) => createRequisitionInTx(tx, input, user, ipAddress));
}

export async function listRequisitions(query: ListRequisitionsQuery, user: AuthUser) {
  const where: Prisma.ManpowerRequisitionWhereInput = {};

  if (user.role_name === ROLES.PROJECT_MANAGER) {
    where.project = { project_manager_id: user.employee_id };
  }

  if (query.project_id !== undefined) where.project_id = query.project_id;
  if (query.requisition_type !== undefined) where.requisition_type = query.requisition_type;
  if (query.requisition_status !== undefined) where.requisition_status = query.requisition_status;
  if (query.is_active !== undefined) where.is_active = query.is_active;

  if (query.search) {
    where.OR = [
      { project: { project_code: { contains: query.search, mode: 'insensitive' } } },
      { project: { project_name: { contains: query.search, mode: 'insensitive' } } },
      { designation: { designation_name: { contains: query.search, mode: 'insensitive' } } },
      { skill: { skill_name: { contains: query.search, mode: 'insensitive' } } },
    ];
  }

  const { page, pageSize, skip } = normalizePagination(query.page, query.pageSize);
  const [items, total] = await requisitionsRepository.findMany(where, skip, pageSize);

  return { items, total, page, pageSize };
}

export async function getRequisitionById(requisitionId: number, user: AuthUser) {
  const existing = await requisitionsRepository.findById(requisitionId);
  if (!existing) {
    throw notFound('Requisition not found.');
  }

  if (user.role_name === ROLES.PROJECT_MANAGER && existing.project.project_manager_id !== user.employee_id) {
    throw forbidden('You can only view requisitions for projects assigned to you.');
  }

  return serializeRequisition(existing);
}

export async function updateRequisition(
  requisitionId: number,
  input: UpdateRequisitionInput,
  user: AuthUser,
  ipAddress?: string,
) {
  const existing = await requisitionsRepository.findById(requisitionId);
  if (!existing) throw notFound('Requisition not found.');

  if (user.role_name === ROLES.PROJECT_MANAGER && existing.project.project_manager_id !== user.employee_id) {
    throw forbidden('You can only edit requisitions for projects assigned to you.');
  }

  if (!existing.is_active || existing.requisition_status !== 'PENDING_APPROVAL') {
    throw badRequest('Requisitions can only be edited while in PENDING_APPROVAL status.');
  }

  const nextDesignationId = input.designation_id ?? existing.designation_id;
  const nextSkillId = input.skill_id ?? existing.skill_id;
  const nextHeadcount = input.headcount ?? existing.headcount;
  const nextType = input.requisition_type ?? existing.requisition_type;
  const nextFromStr = input.required_from ?? existing.required_from.toISOString().slice(0, 10);
  const nextToStr =
    input.required_to !== undefined
      ? input.required_to
      : existing.required_to
        ? existing.required_to.toISOString().slice(0, 10)
        : null;

  const [designation, skill] = await Promise.all([
    prisma.designationMaster.findUnique({ where: { designation_id: nextDesignationId } }),
    prisma.skillMaster.findUnique({ where: { skill_id: nextSkillId } }),
  ]);

  if (!designation || !designation.is_active) {
    throw badRequest('Selected designation must be active.');
  }
  if (user.role_name !== ROLES.SUPER_ADMIN && isReservedSysAdminDesignation(designation.designation_name)) {
    throw forbidden('You are not permitted to assign the System Administrator designation.');
  }
  if (!skill || !skill.is_active) {
    throw badRequest('Selected skill must be active.');
  }

  validateRequisitionDates(
    nextFromStr,
    nextToStr,
    existing.project.project_starting_date,
    existing.project.project_ending_date,
  );

  return prisma.$transaction(async (tx) => {
    const updated = await tx.manpowerRequisition.update({
      where: { requisition_id: requisitionId },
      data: {
        requisition_type: nextType,
        designation_id: nextDesignationId,
        skill_id: nextSkillId,
        headcount: nextHeadcount,
        required_from: toDateOnly(nextFromStr),
        required_to: nextToStr ? toDateOnly(nextToStr) : null,
        updated_by: user.user_id,
      },
      include: requisitionInclude,
    });

    await writeAuditLog(tx, {
      tableName: 'manpower_requisition',
      recordId: requisitionId,
      actionType: 'UPDATE',
      oldValues: {
        requisition_type: existing.requisition_type,
        designation_id: existing.designation_id,
        skill_id: existing.skill_id,
        headcount: existing.headcount,
        required_from: existing.required_from,
        required_to: existing.required_to,
      },
      newValues: {
        requisition_type: updated.requisition_type,
        designation_id: updated.designation_id,
        skill_id: updated.skill_id,
        headcount: updated.headcount,
        required_from: updated.required_from,
        required_to: updated.required_to,
      },
      changedBy: user.user_id,
      ipAddress,
    });

    return serializeRequisition(updated);
  });
}

export async function cancelRequisition(
  requisitionId: number,
  user: AuthUser,
  ipAddress?: string,
) {
  const existing = await requisitionsRepository.findById(requisitionId);
  if (!existing) throw notFound('Requisition not found.');

  if (user.role_name === ROLES.PROJECT_MANAGER && existing.project.project_manager_id !== user.employee_id) {
    throw forbidden('You can only cancel requisitions for projects assigned to you.');
  }

  if (!existing.is_active) {
    throw badRequest('Archived requisitions cannot be cancelled.');
  }

  if (existing.requisition_status === 'CANCELLED' || existing.requisition_status === 'REJECTED') {
    throw badRequest(`Requisition is already ${existing.requisition_status}.`);
  }

  if (existing._count.allocations > 0) {
    throw badRequest('Cannot cancel a requisition that already has active allocations.');
  }

  if (existing.requisition_status !== 'PENDING_APPROVAL' && existing.requisition_status !== 'APPROVED') {
    throw badRequest('Only pending or unallocated approved requisitions can be cancelled.');
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.manpowerRequisition.update({
      where: { requisition_id: requisitionId },
      data: {
        requisition_status: 'CANCELLED',
        updated_by: user.user_id,
      },
      include: requisitionInclude,
    });

    await writeAuditLog(tx, {
      tableName: 'manpower_requisition',
      recordId: requisitionId,
      actionType: 'UPDATE',
      oldValues: { requisition_status: existing.requisition_status },
      newValues: { requisition_status: updated.requisition_status },
      changedBy: user.user_id,
      ipAddress,
    });

    return serializeRequisition(updated);
  });
}

export async function decideRequisition(
  requisitionId: number,
  input: DecideRequisitionInput,
  user: AuthUser,
  ipAddress?: string,
) {
  if (user.role_name !== ROLES.HR_MANAGER && user.role_name !== ROLES.SUPER_ADMIN) {
    throw forbidden('Only HR Manager or Super Admin can record approval decisions.');
  }

  const existing = await requisitionsRepository.findById(requisitionId);
  if (!existing) throw notFound('Requisition not found.');

  if (!existing.is_active) {
    throw badRequest('Archived requisitions cannot be approved or rejected.');
  }

  if (existing.requisition_status !== 'PENDING_APPROVAL') {
    throw badRequest('Only requisitions in PENDING_APPROVAL status can be decided.');
  }

  const levelOneApproval = existing.approvals.find((a) => a.approval_level === 1);
  if (!levelOneApproval) {
    throw badRequest('Level 1 approval record is missing for this requisition.');
  }

  const decidedAt = new Date();
  const cleanComments = input.comments?.trim() || null;

  return prisma.$transaction(async (tx) => {
    const updatedApproval = await tx.requisitionApproval.update({
      where: { approval_id: levelOneApproval.approval_id },
      data: {
        approver_id: user.user_id,
        decision: input.decision,
        comments: cleanComments,
        decided_at: decidedAt,
        updated_by: user.user_id,
      },
    });

    await writeAuditLog(tx, {
      tableName: 'requisition_approval',
      recordId: updatedApproval.approval_id,
      actionType: 'UPDATE',
      oldValues: {
        decision: levelOneApproval.decision,
        approver_id: levelOneApproval.approver_id,
        comments: levelOneApproval.comments,
        decided_at: levelOneApproval.decided_at,
      },
      newValues: {
        decision: updatedApproval.decision,
        approver_id: updatedApproval.approver_id,
        comments: updatedApproval.comments,
        decided_at: updatedApproval.decided_at,
      },
      changedBy: user.user_id,
      ipAddress,
    });

    const updatedRequisition = await tx.manpowerRequisition.update({
      where: { requisition_id: requisitionId },
      data: {
        requisition_status: input.decision,
        updated_by: user.user_id,
      },
      include: requisitionInclude,
    });

    await writeAuditLog(tx, {
      tableName: 'manpower_requisition',
      recordId: requisitionId,
      actionType: 'UPDATE',
      oldValues: { requisition_status: existing.requisition_status },
      newValues: { requisition_status: updatedRequisition.requisition_status },
      changedBy: user.user_id,
      ipAddress,
    });

    return serializeRequisition(updatedRequisition);
  });
}

export async function getRequisitionApprovals(requisitionId: number, user: AuthUser) {
  const existing = await requisitionsRepository.findById(requisitionId);
  if (!existing) throw notFound('Requisition not found.');

  if (user.role_name === ROLES.PROJECT_MANAGER && existing.project.project_manager_id !== user.employee_id) {
    throw forbidden('You can only view approvals for projects assigned to you.');
  }

  return requisitionsRepository.findApprovalsByRequisitionId(requisitionId);
}

export async function toggleRequisitionActive(
  requisitionId: number,
  isActive: boolean,
  user: AuthUser,
  ipAddress?: string,
) {
  const existing = await requisitionsRepository.findById(requisitionId);
  if (!existing) throw notFound('Requisition not found.');

  return prisma.$transaction(async (tx) => {
    const updated = await tx.manpowerRequisition.update({
      where: { requisition_id: requisitionId },
      data: {
        is_active: isActive,
        updated_by: user.user_id,
      },
      include: requisitionInclude,
    });

    await writeAuditLog(tx, {
      tableName: 'manpower_requisition',
      recordId: requisitionId,
      actionType: isActive ? 'UPDATE' : 'SOFT_DELETE',
      oldValues: { is_active: existing.is_active },
      newValues: { is_active: updated.is_active },
      changedBy: user.user_id,
      ipAddress,
    });

    return serializeRequisition(updated);
  });
}

export async function recomputeRequisitionFulfilmentInTx(
  tx: TxClient,
  requisitionId: number,
  actorUserId: number,
  ipAddress?: string,
) {
  const req = await tx.manpowerRequisition.findUnique({
    where: { requisition_id: requisitionId },
    include: {
      _count: {
        select: { allocations: { where: { is_active: true } } },
      },
    },
  });

  if (!req) return;
  if (!['APPROVED', 'PARTIALLY_FULFILLED', 'FULFILLED'].includes(req.requisition_status)) {
    return;
  }

  const filled = req._count.allocations;
  const nextStatus =
    filled <= 0 ? 'APPROVED' : filled >= req.headcount ? 'FULFILLED' : 'PARTIALLY_FULFILLED';

  if (nextStatus !== req.requisition_status) {
    await tx.manpowerRequisition.update({
      where: { requisition_id: requisitionId },
      data: {
        requisition_status: nextStatus,
        updated_by: actorUserId,
      },
    });

    await writeAuditLog(tx, {
      tableName: 'manpower_requisition',
      recordId: requisitionId,
      actionType: 'UPDATE',
      oldValues: { requisition_status: req.requisition_status },
      newValues: { requisition_status: nextStatus },
      changedBy: actorUserId,
      ipAddress,
    });
  }
}
