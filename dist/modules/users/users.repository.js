"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.usersRepository = exports.safeUserSelect = void 0;
const prisma_1 = require("../../lib/prisma");
exports.safeUserSelect = {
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
};
exports.usersRepository = {
    findMany(where, skip, take) {
        return Promise.all([
            prisma_1.prisma.userManager.findMany({
                where,
                select: exports.safeUserSelect,
                orderBy: { user_id: 'asc' },
                skip,
                take,
            }),
            prisma_1.prisma.userManager.count({ where }),
        ]);
    },
    findUnlinkedActiveEmployees() {
        return prisma_1.prisma.employeeMaster.findMany({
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
    findById(userId) {
        return prisma_1.prisma.userManager.findUnique({
            where: { user_id: userId },
            include: { employee: true, role: true },
        });
    },
    findByUsernameInsensitive(username) {
        return prisma_1.prisma.userManager.findFirst({
            where: { username: { equals: username, mode: 'insensitive' } },
        });
    },
    findByEmployeeId(employeeId) {
        return prisma_1.prisma.userManager.findUnique({ where: { employee_id: employeeId } });
    },
};
