import { NextFunction, Request, Response } from 'express';
import { ALLOWED_ROLES } from '../config/constants';
import { env } from '../config/env';
import { forbidden, unauthorized } from '../errors/httpErrors';
import { verifyAccessToken } from '../lib/jwt';
import { prisma } from '../lib/prisma';
import { RoleName } from '../types/express';

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = req.cookies?.[env.COOKIE_NAME];
    if (!token || typeof token !== 'string') {
      throw unauthorized('Authentication required.');
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch {
      throw unauthorized('Invalid or expired session.');
    }

    const user = await prisma.userManager.findUnique({
      where: { user_id: Number(decoded.sub) },
      include: {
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
            employee_name: true,
            employee_email: true,
            is_active: true,
          },
        },
      },
    });

    if (!user || !user.is_active || !user.role.is_active || !user.employee.is_active) {
      throw unauthorized('Account is inactive or unavailable.');
    }

    if (!ALLOWED_ROLES.includes(user.role.role_name as RoleName)) {
      throw forbidden('Role is not permitted.');
    }

    req.user = {
      user_id: user.user_id,
      employee_id: user.employee_id,
      role_id: user.role_id,
      role_name: user.role.role_name as RoleName,
      username: user.username,
      employee_name: user.employee.employee_name,
      employee_email: user.employee.employee_email,
      must_change_password: user.must_change_password,
    };

    const forwarded = req.headers['x-forwarded-for'];
    const ip = Array.isArray(forwarded)
      ? forwarded[0]
      : typeof forwarded === 'string'
        ? forwarded.split(',')[0].trim()
        : req.ip;
    req.clientIp = ip || undefined;

    next();
  } catch (err) {
    next(err);
  }
}
