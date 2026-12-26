import { Prisma } from '@prisma/client';
import { ROLES } from '../../config/constants';
import { badRequest, conflict, notFound } from '../../errors/httpErrors';
import { writeAuditLog } from '../../lib/audit';
import { hashPassword } from '../../lib/hash';
import { normalizePagination } from '../../lib/pagination';
import { prisma } from '../../lib/prisma';
import { safeUserSelect, usersRepository } from './users.repository';
import {
  CreateProjectInchargeUserInput,
  CreateUserInput,
  ListUsersQuery,
  UpdateUserRoleInput,
  UpdateUserStatusInput,
} from './users.schema';

export async function listUsers(query: ListUsersQuery) {
  const where: Prisma.UserManagerWhereInput = {};

  if (query.role_id !== undefined) where.role_id = query.role_id;
  if (query.is_active !== undefined) where.is_active = query.is_active;
  if (query.search) {
    where.OR = [
      { username: { contains: query.search, mode: 'insensitive' } },
      { employee: { employee_name: { contains: query.search, mode: 'insensitive' } } },
      { employee: { employee_email: { contains: query.search, mode: 'insensitive' } } },
      { employee: { employee_code: { contains: query.search, mode: 'insensitive' } } },
    ];
  }

  const { page, pageSize, skip } = normalizePagination(query.page, query.pageSize);
  const [items, total] = await usersRepository.findMany(where, skip, pageSize);

  return { items, total, page, pageSize };
}

export async function listUnlinkedEmployees() {
  return usersRepository.findUnlinkedActiveEmployees();
}

export async function createUser(input: CreateUserInput, actorUserId: number, ipAddress?: string) {
  const [employee, role, existingUsername, existingForEmp] = await Promise.all([
    prisma.employeeMaster.findUnique({ where: { employee_id: input.employee_id } }),
    prisma.roleMaster.findUnique({ where: { role_id: input.role_id } }),
    usersRepository.findByUsernameInsensitive(input.username),
    usersRepository.findByEmployeeId(input.employee_id),
  ]);

  if (!employee || !employee.is_active || employee.employee_activity_status !== 'ACTIVE') {
    throw badRequest('Selected employee must be active.');
  }
  if (!role || !role.is_active) {
    throw badRequest('Selected role is invalid or inactive.');
  }
  if (existingUsername) {
    throw conflict('Username is already in use.');
  }
  if (existingForEmp) {
    throw conflict('This employee already has a user account.');
  }

  const passwordHash = await hashPassword(input.password);

  return prisma.$transaction(async (tx) => {
    const created = await tx.userManager.create({
      data: {
        employee_id: input.employee_id,
        role_id: input.role_id,
        username: input.username,
        password_hash: passwordHash,
        is_active: true,
        created_by: actorUserId,
        updated_by: actorUserId,
      },
      select: safeUserSelect,
    });

    await writeAuditLog(tx, {
      tableName: 'user_manager',
      recordId: created.user_id,
      actionType: 'INSERT',
      oldValues: null,
      newValues: {
        user_id: created.user_id,
        employee_id: created.employee_id,
        role_id: created.role_id,
        username: created.username,
        is_active: created.is_active,
      },
      changedBy: actorUserId,
      ipAddress,
    });

    return created;
  });
}

export async function createProjectInchargeUser(
  input: CreateProjectInchargeUserInput,
  actorUserId: number,
  ipAddress?: string,
) {
  const piRole = await prisma.roleMaster.findFirst({
    where: {
      role_name: { equals: ROLES.PROJECT_MANAGER, mode: 'insensitive' },
      is_active: true,
    },
  });
  if (!piRole) {
    throw badRequest('Project Incharge role is not available.');
  }

  const [employee, existingUsername, existingForEmp] = await Promise.all([
    prisma.employeeMaster.findUnique({ where: { employee_id: input.employee_id } }),
    usersRepository.findByUsernameInsensitive(input.username),
    usersRepository.findByEmployeeId(input.employee_id),
  ]);

  if (!employee || !employee.is_active || employee.employee_activity_status !== 'ACTIVE') {
    throw badRequest('Selected employee must be active.');
  }
  if (existingUsername) {
    throw conflict('Username is already in use.');
  }
  if (existingForEmp) {
    throw conflict('This employee already has a user account.');
  }

  const passwordHash = await hashPassword(input.password);

  return prisma.$transaction(async (tx) => {
    const created = await tx.userManager.create({
      data: {
        employee_id: input.employee_id,
        role_id: piRole.role_id,
        username: input.username,
        password_hash: passwordHash,
        must_change_password: true,
        is_active: true,
        created_by: actorUserId,
        updated_by: actorUserId,
      },
      select: safeUserSelect,
    });

    await writeAuditLog(tx, {
      tableName: 'user_manager',
      recordId: created.user_id,
      actionType: 'INSERT',
      oldValues: null,
      newValues: {
        user_id: created.user_id,
        employee_id: created.employee_id,
        role_id: created.role_id,
        username: created.username,
        must_change_password: true,
        is_active: created.is_active,
      },
      changedBy: actorUserId,
      ipAddress,
    });

    return created;
  });
}

export async function updateUserRole(
  userId: number,
  input: UpdateUserRoleInput,
  actorUserId: number,
  ipAddress?: string,
) {
  const [existing, role] = await Promise.all([
    usersRepository.findById(userId),
    prisma.roleMaster.findUnique({ where: { role_id: input.role_id } }),
  ]);

  if (!existing) throw notFound('User not found.');
  if (!role || !role.is_active) throw badRequest('Selected role is invalid or inactive.');

  return prisma.$transaction(async (tx) => {
    const updated = await tx.userManager.update({
      where: { user_id: userId },
      data: {
        role_id: input.role_id,
        updated_by: actorUserId,
      },
      select: safeUserSelect,
    });

    await writeAuditLog(tx, {
      tableName: 'user_manager',
      recordId: userId,
      actionType: 'UPDATE',
      oldValues: { role_id: existing.role_id },
      newValues: { role_id: updated.role_id },
      changedBy: actorUserId,
      ipAddress,
    });

    return updated;
  });
}

export async function updateUserStatus(
  userId: number,
  input: UpdateUserStatusInput,
  actorUserId: number,
  ipAddress?: string,
) {
  if (userId === actorUserId && !input.is_active) {
    throw badRequest('You cannot deactivate your own account.');
  }

  const existing = await usersRepository.findById(userId);
  if (!existing) throw notFound('User not found.');

  if (input.is_active && !existing.role.is_active) {
    throw badRequest('Cannot activate account because the assigned role is archived.');
  }

  if (input.is_active && existing.employee.employee_activity_status !== 'ACTIVE') {
    throw badRequest('Cannot activate account for a resigned or terminated employee.');
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.userManager.update({
      where: { user_id: userId },
      data: {
        is_active: input.is_active,
        updated_by: actorUserId,
      },
      select: safeUserSelect,
    });

    if (existing.is_active !== updated.is_active) {
      await writeAuditLog(tx, {
        tableName: 'user_manager',
        recordId: userId,
        actionType: input.is_active ? 'UPDATE' : 'SOFT_DELETE',
        oldValues: { is_active: existing.is_active },
        newValues: { is_active: updated.is_active },
        changedBy: actorUserId,
        ipAddress,
      });
    }

    // Activating a user whose linked ACTIVE employee was archived must also restore
    // employee_master.is_active so login and authentication checks succeed.
    if (input.is_active && !existing.employee.is_active) {
      await tx.employeeMaster.update({
        where: { employee_id: existing.employee_id },
        data: {
          is_active: true,
          updated_by: actorUserId,
        },
      });

      await writeAuditLog(tx, {
        tableName: 'employee_master',
        recordId: existing.employee_id,
        actionType: 'UPDATE',
        oldValues: { is_active: false },
        newValues: { is_active: true },
        changedBy: actorUserId,
        ipAddress,
      });

      return tx.userManager.findUniqueOrThrow({
        where: { user_id: userId },
        select: safeUserSelect,
      });
    }

    return updated;
  });
}
