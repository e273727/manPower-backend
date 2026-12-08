import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';

export const auditRepository = {
  findMany(where: Prisma.AuditLogWhereInput, skip: number, take: number) {
    return Promise.all([
      prisma.auditLog.findMany({
        where,
        include: {
          changedByUser: {
            select: {
              user_id: true,
              username: true,
              employee: { select: { employee_name: true } },
            },
          },
        },
        orderBy: { changed_at: 'desc' },
        skip,
        take,
      }),
      prisma.auditLog.count({ where }),
    ]);
  },
};
