"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listAuditLogs = listAuditLogs;
const prisma_1 = require("../../lib/prisma");
async function listAuditLogs(query) {
    const where = {};
    if (query.table_name)
        where.table_name = query.table_name;
    if (query.action_type)
        where.action_type = query.action_type;
    if (query.search) {
        const numericId = Number(query.search);
        where.OR = [
            { table_name: { contains: query.search, mode: 'insensitive' } },
            { ip_address: { contains: query.search, mode: 'insensitive' } },
            { changedByUser: { username: { contains: query.search, mode: 'insensitive' } } },
            ...(Number.isInteger(numericId) && numericId > 0 ? [{ record_id: numericId }] : []),
        ];
    }
    const skip = (query.page - 1) * query.pageSize;
    const [rows, total] = await Promise.all([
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
            take: query.pageSize,
        }),
        prisma_1.prisma.auditLog.count({ where }),
    ]);
    const items = rows.map((row) => ({
        audit_id: row.audit_id.toString(),
        table_name: row.table_name,
        record_id: row.record_id,
        action_type: row.action_type,
        old_values: row.old_values,
        new_values: row.new_values,
        changed_by: row.changed_by,
        changed_by_user: row.changedByUser,
        changed_at: row.changed_at,
        ip_address: row.ip_address,
    }));
    return { items, total, page: query.page, pageSize: query.pageSize };
}
