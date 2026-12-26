import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';

export const employeeInclude = {
  designation: { select: { designation_id: true, designation_name: true } },
  education: { select: { education_id: true, education_name: true } },
  gender: { select: { gender_id: true, gender_name: true } },
  state: { select: { state_id: true, state_name: true } },
  district: { select: { district_id: true, district_name: true } },
  pincode: { select: { pincode_id: true, pincode: true } },
  unit: {
    select: {
      unit_id: true,
      unit_name: true,
      department: { select: { department_id: true, department_name: true } },
    },
  },
  userAccount: {
    select: {
      user_id: true,
      username: true,
      is_active: true,
      role: { select: { role_id: true, role_name: true } },
    },
  },
} satisfies Prisma.EmployeeMasterInclude;

export const employeesRepository = {
  async findMany(where: Prisma.EmployeeMasterWhereInput, skip: number, take: number) {
    const [rows, total] = await Promise.all([
      prisma.employeeMaster.findMany({
        where,
        include: {
          ...employeeInclude,
          allocations: {
            where: {
              is_active: true,
              allocation_status: 'ALLOCATED',
              project: { is_active: true, activity_status: { in: ['PLANNED', 'ACTIVE'] } },
            },
            select: {
              project_id: true,
              project: { select: { project_id: true, project_name: true } },
            },
          },
          managedProjects: {
            where: {
              is_active: true,
              activity_status: { in: ['PLANNED', 'ACTIVE'] },
            },
            select: {
              project_id: true,
              project_name: true,
            },
          },
        },
        orderBy: { employee_code: 'asc' },
        skip,
        take,
      }),
      prisma.employeeMaster.count({ where }),
    ]);

    const items = rows.map(({ allocations, managedProjects, ...emp }) => {
      const seen = new Map<number, { project_id: number; project_name: string }>();
      for (const a of allocations) {
        if (!seen.has(a.project_id)) {
          seen.set(a.project_id, a.project);
        }
      }
      for (const mp of managedProjects) {
        if (!seen.has(mp.project_id)) {
          seen.set(mp.project_id, mp);
        }
      }
      const active_projects = Array.from(seen.values());
      return {
        ...emp,
        active_projects_count: active_projects.length,
        active_projects,
      };
    });

    return [items, total] as const;
  },

  findActiveOptions() {
    return prisma.employeeMaster.findMany({
      where: { is_active: true, employee_activity_status: 'ACTIVE' },
      select: {
        employee_id: true,
        employee_code: true,
        employee_name: true,
        designation: { select: { designation_name: true } },
      },
      orderBy: { employee_name: 'asc' },
    });
  },

  findDetailById(employeeId: number) {
    return prisma.employeeMaster.findUnique({
      where: { employee_id: employeeId },
      include: {
        ...employeeInclude,
        skills: {
          include: { skill: { select: { skill_id: true, skill_name: true, is_active: true } } },
          orderBy: { skill: { skill_name: 'asc' } },
        },
        additionalEducations: {
          include: { education: { select: { education_id: true, education_name: true } } },
          orderBy: { employee_education_id: 'asc' },
        },
        contractHistory: {
          include: {
            createdByUser: {
              select: {
                user_id: true,
                username: true,
                employee: { select: { employee_name: true } },
              },
            },
          },
          orderBy: [{ created_at: 'desc' }, { extension_id: 'desc' }],
        },
        managedProjects: {
          where: { is_active: true },
          select: {
            project_id: true,
            project_name: true,
            activity_status: true,
          },
        },
        allocations: {
          where: { is_active: true, allocation_status: 'ALLOCATED' },
          select: {
            allocation_id: true,
            project_id: true,
            project_role: true,
            allocation_start_date: true,
            allocation_end_date: true,
            project: {
              select: {
                project_id: true,
                project_name: true,
                activity_status: true,
              },
            },
          },
          orderBy: { allocation_start_date: 'desc' },
        },
      },
    });
  },
};
