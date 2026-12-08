"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listAuditLogsQuerySchema = void 0;
const zod_1 = require("zod");
exports.listAuditLogsQuerySchema = zod_1.z.object({
    search: zod_1.z.string().trim().optional(),
    table_name: zod_1.z.string().trim().optional(),
    action_type: zod_1.z.enum(['INSERT', 'UPDATE', 'DELETE', 'SOFT_DELETE']).optional(),
    page: zod_1.z.coerce.number().int().min(1).default(1),
    pageSize: zod_1.z.coerce.number().int().min(1).max(100).default(25),
});
