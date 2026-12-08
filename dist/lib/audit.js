"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.writeAuditLog = writeAuditLog;
const client_1 = require("@prisma/client");
function sanitizeSnapshot(value) {
    if (value === undefined)
        return undefined;
    if (value === null)
        return client_1.Prisma.JsonNull;
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
        if (k === 'password_hash' || k === 'password')
            continue;
        if (v instanceof Date) {
            clean[k] = v.toISOString();
        }
        else if (typeof v === 'bigint') {
            clean[k] = v.toString();
        }
        else {
            clean[k] = v;
        }
    }
    return clean;
}
async function writeAuditLog(tx, params) {
    await tx.auditLog.create({
        data: {
            table_name: params.tableName,
            record_id: params.recordId,
            action_type: params.actionType,
            old_values: sanitizeSnapshot(params.oldValues),
            new_values: sanitizeSnapshot(params.newValues),
            changed_by: params.changedBy ?? null,
            ip_address: params.ipAddress ? params.ipAddress.slice(0, 45) : null,
        },
    });
}
