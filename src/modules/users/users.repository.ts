import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';

export const safeUserSelect = {
  user_id: true,
  role_id: true,
  employee_id: true,
  username: true,
  is_active: true,
  last_login_at: true,
  created_at: true,
  updated_at: true,
  created_by: true,
  updated_by: true,
  role: {
    select: {
      role_id: true,
      role_name: true,
      is_active: true,
    },
  },
  employee: {
    select: {
      employee_id: true,
      employee_code: true,
      employee_name: true,
      employee_email: true,
      employee_activity_status: true,
      is_active: true,
    },
  },
} satisfies Prisma.UserManagerSelect;

export const usersRepository = {
  findMany(where: Prisma.UserManagerWhereInput, skip: number, take: number) {
    return Promise.all([
      prisma.userManager.findMany({
        where,
        select: safeUserSelect,
        orderBy: { user_id: 'asc' },
        skip,
        take,
      }),
      prisma.userManager.count({ where }),
    ]);
  },

  findUnlinkedActiveEmployees() {
    return prisma.employeeMaster.findMany({
      where: {
        is_active: true,
        employee_activity_status: 'ACTIVE',
        userAccount: null,
      },
      select: {
        employee_id: true,
        employee_code: true,
        employee_name: true,
        employee_email: true,
      },
      orderBy: { employee_name: 'asc' },
    });
  },

  findById(userId: number) {
    return prisma.userManager.findUnique({
      where: { user_id: userId },
      include: { employee: true, role: true },
    });
  },

  findByUsernameInsensitive(username: string) {
    return prisma.userManager.findFirst({
      where: { username: { equals: username, mode: 'insensitive' } },
    });
  },

  findByEmployeeId(employeeId: number) {
    return prisma.userManager.findUnique({ where: { employee_id: employeeId } });
  },
};
