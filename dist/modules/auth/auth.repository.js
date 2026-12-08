"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRepository = void 0;
const prisma_1 = require("../../lib/prisma");
exports.authRepository = {
    findAccountByIdentifier(identifier) {
        return prisma_1.prisma.userManager.findFirst({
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
    updateLastLogin(userId) {
        return prisma_1.prisma.userManager.update({
            where: { user_id: userId },
            data: { last_login_at: new Date() },
        });
    },
};
