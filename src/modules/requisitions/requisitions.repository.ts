import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';

export const requisitionInclude = {
  project: {
    select: {
      project_id: true,
      project_code: true,
      project_name: true,
      project_manager_id: true,
      project_starting_date: true,
      project_ending_date: true,
      activity_status: true,
      is_active: true,
    },
  },
  requestedByUser: {
    select: {
      user_id: true,
      username: true,
      employee: {
        select: {
          employee_id: true,
          employee_code: true,
          employee_name: true,
        },
      },
    },
  },
  designation: {
    select: {
      designation_id: true,
      designation_name: true,
    },
  },
  skill: {
    select: {
      skill_id: true,
      skill_name: true,
    },
  },
  approvals: {
    where: { is_active: true },
    orderBy: { approval_level: 'asc' },
    include: {
      approver: {
        select: {
          user_id: true,
          username: true,
          employee: {
            select: {
              employee_id: true,
              employee_code: true,
              employee_name: true,
            },
          },
        },
      },
    },
  },
  _count: {
    select: {
      allocations: {
        where: { is_active: true },
      },
    },
  },
} satisfies Prisma.ManpowerRequisitionInclude;

export type RequisitionWithRelations = Prisma.ManpowerRequisitionGetPayload<{
  include: typeof requisitionInclude;
}>;

export function serializeRequisition(row: RequisitionWithRelations) {
  const { _count, ...rest } = row;
  return {
    ...rest,
    filled_count: _count.allocations,
  };
}

export const requisitionsRepository = {
  async findMany(where: Prisma.ManpowerRequisitionWhereInput, skip: number, take: number) {
    const [rows, total] = await Promise.all([
      prisma.manpowerRequisition.findMany({
        where,
        include: requisitionInclude,
        orderBy: { requisition_id: 'desc' },
        skip,
        take,
      }),
      prisma.manpowerRequisition.count({ where }),
    ]);

    return [rows.map(serializeRequisition), total] as const;
  },

  findById(requisitionId: number) {
    return prisma.manpowerRequisition.findUnique({
      where: { requisition_id: requisitionId },
      include: requisitionInclude,
    });
  },

  findApprovalsByRequisitionId(requisitionId: number) {
    return prisma.requisitionApproval.findMany({
      where: { requisition_id: requisitionId, is_active: true },
      orderBy: { approval_level: 'asc' },
      include: {
        approver: {
          select: {
            user_id: true,
            username: true,
            employee: {
              select: {
                employee_id: true,
                employee_code: true,
                employee_name: true,
              },
            },
          },
        },
      },
    });
  },
};
