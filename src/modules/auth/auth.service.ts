import { forbidden, unauthorized } from '../../errors/httpErrors';
import { verifyPassword } from '../../lib/hash';
import { signAccessToken } from '../../lib/jwt';
import { AuthUser, RoleName } from '../../types/express';
import { authRepository } from './auth.repository';
import { LoginInput } from './auth.schema';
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
  };

  return { token, user };
}
