import { badRequest, forbidden, unauthorized } from '../../errors/httpErrors';
import { writeAuditLog } from '../../lib/audit';
import { hashPassword, verifyPassword } from '../../lib/hash';
import { signAccessToken } from '../../lib/jwt';
import { prisma } from '../../lib/prisma';
import { AuthUser, RoleName } from '../../types/express';
import { authRepository } from './auth.repository';
import { ChangePasswordInput, LoginInput } from './auth.schema';
import { AuthResult } from './auth.types';

export async function authenticateUser(input: LoginInput): Promise<AuthResult> {
  const loginKey = (input.identifier || input.username || input.email || '').trim();
  const userRecord = await authRepository.findAccountByIdentifier(loginKey);

  if (!userRecord) {
    throw unauthorized('Invalid credentials.');
  }

  const passwordValid = await verifyPassword(input.password, userRecord.password_hash);
  if (!passwordValid) {
    throw unauthorized('Invalid credentials.');
  }

  if (!userRecord.is_active || !userRecord.role.is_active || !userRecord.employee.is_active) {
    throw forbidden('Account is deactivated. Contact your Super Admin.');
  }

  await authRepository.updateLastLogin(userRecord.user_id);

  const token = signAccessToken({
    sub: userRecord.user_id,
    role_id: userRecord.role_id,
    role_name: userRecord.role.role_name as RoleName,
  });

  const user: AuthUser = {
    user_id: userRecord.user_id,
    employee_id: userRecord.employee_id,
    role_id: userRecord.role_id,
    role_name: userRecord.role.role_name as RoleName,
    username: userRecord.username,
    employee_name: userRecord.employee.employee_name,
    employee_email: userRecord.employee.employee_email,
    must_change_password: userRecord.must_change_password,
  };

  return { token, user };
}

export async function changePassword(
  userId: number,
  input: ChangePasswordInput,
  ipAddress?: string,
): Promise<void> {
  const account = await prisma.userManager.findUnique({ where: { user_id: userId } });
  if (!account || !account.is_active) {
    throw unauthorized('Account is inactive or unavailable.');
  }
  const currentValid = await verifyPassword(input.current_password, account.password_hash);
  if (!currentValid) {
    throw badRequest('Current password is incorrect.');
  }
  if (input.current_password === input.new_password) {
    throw badRequest('New password must be different from your current password.');
  }
  const nextHash = await hashPassword(input.new_password);
  await prisma.$transaction(async (tx) => {
    await tx.userManager.update({
      where: { user_id: userId },
      data: {
        password_hash: nextHash,
        must_change_password: false,
        updated_by: userId,
      },
    });
    await writeAuditLog(tx, {
      tableName: 'user_manager',
      recordId: userId,
      actionType: 'UPDATE',
      oldValues: { must_change_password: account.must_change_password },
      newValues: { must_change_password: false, password_changed: true },
      changedBy: userId,
      ipAddress,
    });
  });
}
