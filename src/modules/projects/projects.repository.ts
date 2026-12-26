import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';

export const projectInclude = {
  projectManager: {
    select: {
      employee_id: true,
      employee_code: true,
      employee_name: true,
      employee_email: true,
      designation: { select: { designation_name: true } },
    },
  },
  ownerUnit: {
    select: {
      unit_id: true,
      unit_name: true,
      department: { select: { department_id: true, department_name: true } },
    },
  },
  _count: {
    select: {
      documents: {
        where: { is_active: true },
      },
    },
  },
} satisfies Prisma.ProjectMasterInclude;

export const projectsRepository = {
  async findMany(where: Prisma.ProjectMasterWhereInput, skip: number, take: number) {
    const [rows, total] = await Promise.all([
      prisma.projectMaster.findMany({
        where,
        include: {
          ...projectInclude,
          allocations: {
            where: {
              is_active: true,
              allocation_status: 'ALLOCATED',
              employee: {
                is_active: true,
                employee_activity_status: 'ACTIVE',
              },
            },
            select: {
              employee_id: true,
            },
          },
        },
        orderBy: { project_id: 'desc' },
        skip,
        take,
      }),
      prisma.projectMaster.count({ where }),
    ]);

    const items = rows.map(({ allocations, ...proj }) => ({
      ...proj,
      active_employees_count: new Set(allocations.map((a) => a.employee_id)).size,
    }));

    return [items, total] as const;
  },

  findById(projectId: number) {
    return prisma.projectMaster.findUnique({
      where: { project_id: projectId },
      include: projectInclude,
    });
  },
};
