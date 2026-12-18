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
  findMany(where: Prisma.ProjectMasterWhereInput, skip: number, take: number) {
    return Promise.all([
      prisma.projectMaster.findMany({
        where,
        include: projectInclude,
        orderBy: { project_id: 'desc' },
        skip,
        take,
      }),
      prisma.projectMaster.count({ where }),
    ]);
  },

  findById(projectId: number) {
    return prisma.projectMaster.findUnique({
      where: { project_id: projectId },
      include: projectInclude,
    });
  },
};
