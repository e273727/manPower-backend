"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toggleAllocationActiveSchema = exports.releaseAllocationSchema = exports.updateAllocationSchema = exports.createAllocationSchema = exports.eligibleEmployeesQuerySchema = exports.listAllocationsQuerySchema = exports.ALLOCATION_STATUSES = void 0;
const zod_1 = require("zod");
const dateStringSchema = zod_1.z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format.');
exports.ALLOCATION_STATUSES = ['ALLOCATED', 'RELEASED'];
exports.listAllocationsQuerySchema = zod_1.z.object({
    search: zod_1.z.string().trim().optional(),
    project_id: zod_1.z.coerce.number().int().positive().optional(),
    employee_id: zod_1.z.coerce.number().int().positive().optional(),
    requisition_id: zod_1.z.coerce.number().int().positive().optional(),
    allocation_status: zod_1.z.enum(exports.ALLOCATION_STATUSES).optional(),
    is_active: zod_1.z
        .enum(['true', 'false'])
        .transform((v) => v === 'true')
        .optional(),
    page: zod_1.z.coerce.number().int().min(1).default(1),
    pageSize: zod_1.z.coerce.number().int().min(1).max(100).default(20),
});
exports.eligibleEmployeesQuerySchema = zod_1.z.object({
    skill_id: zod_1.z.coerce.number().int().positive().optional(),
    only_matching: zod_1.z
        .enum(['true', 'false'])
        .transform((v) => v === 'true')
        .optional(),
});
exports.createAllocationSchema = zod_1.z.object({
    requisition_id: zod_1.z.coerce.number().int().positive('Approved requisition is required.'),
    project_id: zod_1.z.coerce.number().int().positive('Project is required.'),
    employee_id: zod_1.z.coerce.number().int().positive('Employee is required.'),
    project_role: zod_1.z.string().trim().min(1, 'Project role is required.').max(100),
    remuneration: zod_1.z.coerce
        .number()
        .min(0, 'Remuneration cannot be negative.')
        .optional()
        .nullable(),
    allocation_start_date: dateStringSchema,
    allocation_end_date: dateStringSchema.optional().nullable(),
});
exports.updateAllocationSchema = zod_1.z.object({
    project_role: zod_1.z.string().trim().min(1, 'Project role is required.').max(100).optional(),
    remuneration: zod_1.z.coerce
        .number()
        .min(0, 'Remuneration cannot be negative.')
        .optional()
        .nullable(),
    allocation_start_date: dateStringSchema.optional(),
    allocation_end_date: dateStringSchema.optional().nullable(),
});
exports.releaseAllocationSchema = zod_1.z.object({
    allocation_end_date: dateStringSchema,
});
exports.toggleAllocationActiveSchema = zod_1.z.object({
    is_active: zod_1.z.boolean(),
});
