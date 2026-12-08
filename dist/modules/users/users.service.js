"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listUsers = listUsers;
exports.listUnlinkedEmployees = listUnlinkedEmployees;
exports.createUser = createUser;
exports.updateUserRole = updateUserRole;
exports.updateUserStatus = updateUserStatus;
const httpErrors_1 = require("../../errors/httpErrors");
const audit_1 = require("../../lib/audit");
const hash_1 = require("../../lib/hash");
const pagination_1 = require("../../lib/pagination");
const prisma_1 = require("../../lib/prisma");
const users_repository_1 = require("./users.repository");
async function listUsers(query) {
    const where = {};
    if (query.role_id !== undefined)
        where.role_id = query.role_id;
    if (query.is_active !== undefined)
        where.is_active = query.is_active;
    if (query.search) {
        where.OR = [
            { username: { contains: query.search, mode: 'insensitive' } },
            { employee: { employee_name: { contains: query.search, mode: 'insensitive' } } },
            { employee: { employee_email: { contains: query.search, mode: 'insensitive' } } },
            { employee: { employee_code: { contains: query.search, mode: 'insensitive' } } },
        ];
    }
    const { page, pageSize, skip } = (0, pagination_1.normalizePagination)(query.page, query.pageSize);
    const [items, total] = await users_repository_1.usersRepository.findMany(where, skip, pageSize);
    return { items, total, page, pageSize };
}
async function listUnlinkedEmployees() {
    return users_repository_1.usersRepository.findUnlinkedActiveEmployees();
}
async function createUser(input, actorUserId, ipAddress) {
    const [employee, role, existingUsername, existingForEmp] = await Promise.all([
        prisma_1.prisma.employeeMaster.findUnique({ where: { employee_id: input.employee_id } }),
        prisma_1.prisma.roleMaster.findUnique({ where: { role_id: input.role_id } }),
        users_repository_1.usersRepository.findByUsernameInsensitive(input.username),
        users_repository_1.usersRepository.findByEmployeeId(input.employee_id),
    ]);
    if (!employee || !employee.is_active || employee.employee_activity_status !== 'ACTIVE') {
        throw (0, httpErrors_1.badRequest)('Selected employee must be active.');
    }
    if (!role || !role.is_active) {
        throw (0, httpErrors_1.badRequest)('Selected role is invalid or inactive.');
    }
    if (existingUsername) {
        throw (0, httpErrors_1.conflict)('Username is already in use.');
    }
    if (existingForEmp) {
        throw (0, httpErrors_1.conflict)('This employee already has a user account.');
    }
    const passwordHash = await (0, hash_1.hashPassword)(input.password);
    return prisma_1.prisma.$transaction(async (tx) => {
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
            select: users_repository_1.safeUserSelect,
        });
        await (0, audit_1.writeAuditLog)(tx, {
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
async function updateUserRole(userId, input, actorUserId, ipAddress) {
    const [existing, role] = await Promise.all([
        users_repository_1.usersRepository.findById(userId),
        prisma_1.prisma.roleMaster.findUnique({ where: { role_id: input.role_id } }),
    ]);
    if (!existing)
        throw (0, httpErrors_1.notFound)('User not found.');
    if (!role || !role.is_active)
        throw (0, httpErrors_1.badRequest)('Selected role is invalid or inactive.');
    return prisma_1.prisma.$transaction(async (tx) => {
        const updated = await tx.userManager.update({
            where: { user_id: userId },
            data: {
                role_id: input.role_id,
                updated_by: actorUserId,
            },
            select: users_repository_1.safeUserSelect,
        });
        await (0, audit_1.writeAuditLog)(tx, {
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
async function updateUserStatus(userId, input, actorUserId, ipAddress) {
    if (userId === actorUserId && !input.is_active) {
        throw (0, httpErrors_1.badRequest)('You cannot deactivate your own account.');
    }
    const existing = await users_repository_1.usersRepository.findById(userId);
    if (!existing)
        throw (0, httpErrors_1.notFound)('User not found.');
    if (input.is_active && !existing.role.is_active) {
        throw (0, httpErrors_1.badRequest)('Cannot activate account because the assigned role is archived.');
    }
    if (input.is_active && existing.employee.employee_activity_status !== 'ACTIVE') {
        throw (0, httpErrors_1.badRequest)('Cannot activate account for a resigned or terminated employee.');
    }
    return prisma_1.prisma.$transaction(async (tx) => {
        const updated = await tx.userManager.update({
            where: { user_id: userId },
            data: {
                is_active: input.is_active,
                updated_by: actorUserId,
            },
            select: users_repository_1.safeUserSelect,
        });
        if (existing.is_active !== updated.is_active) {
            await (0, audit_1.writeAuditLog)(tx, {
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
            await (0, audit_1.writeAuditLog)(tx, {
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
                select: users_repository_1.safeUserSelect,
            });
        }
        return updated;
    });
}
