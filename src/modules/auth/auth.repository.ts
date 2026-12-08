import { prisma } from '../../lib/prisma';

export const authRepository = {
  findAccountByIdentifier(identifier: string) {
    return prisma.userManager.findFirst({
      where: {
        OR: [
          { username: { equals: identifier, mode: 'insensitive' } },
          { employee: { employee_email: { equals: identifier, mode: 'insensitive' } } },
        ],
      },
      include: {
        role: true,
        employee: true,
      },
    });
  },

  updateLastLogin(userId: number) {
    return prisma.userManager.update({
      where: { user_id: userId },
      data: { last_login_at: new Date() },
    });
  },
};
