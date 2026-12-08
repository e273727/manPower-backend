"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.auditRepository = void 0;
const prisma_1 = require("../../lib/prisma");
exports.auditRepository = {
    findMany(where, skip, take) {
        return Promise.all([
            prisma_1.prisma.auditLog.findMany({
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
            prisma_1.prisma.auditLog.count({ where }),
        ]);
    },
};
