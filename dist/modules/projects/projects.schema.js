"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toggleProjectActiveSchema = exports.updateProjectSchema = exports.createProjectSchema = exports.listProjectsQuerySchema = exports.PROJECT_STATUSES = void 0;
const zod_1 = require("zod");
const requisitions_schema_1 = require("../requisitions/requisitions.schema");
const dateStringSchema = zod_1.z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format.');
exports.PROJECT_STATUSES = ['PLANNED', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED'];
exports.listProjectsQuerySchema = zod_1.z.object({
    search: zod_1.z.string().trim().optional(),
    activity_status: zod_1.z.enum(exports.PROJECT_STATUSES).optional(),
    is_active: zod_1.z
        .enum(['true', 'false'])
        .transform((v) => v === 'true')
        .optional(),
    page: zod_1.z.coerce.number().int().min(1).default(1),
    pageSize: zod_1.z.coerce.number().int().min(1).max(100).default(20),
});
const projectBaseSchema = zod_1.z.object({
    project_code: zod_1.z.string().trim().min(1, 'Project code is required.').max(30),
    project_name: zod_1.z.string().trim().min(2, 'Project name is required.').max(150),
    project_description: zod_1.z.string().trim().optional().nullable(),
    project_funded_by: zod_1.z.string().trim().max(150).optional().nullable(),
    project_fund_allocated: zod_1.z.coerce
        .number()
        .min(0, 'Allocated fund cannot be negative.')
        .optional()
        .nullable(),
    project_starting_date: dateStringSchema,
    project_ending_date: dateStringSchema.optional().nullable(),
    activity_status: zod_1.z.enum(exports.PROJECT_STATUSES).default('PLANNED'),
    project_manager_id: zod_1.z.coerce.number().int().positive('Project manager is required.'),
});
exports.createProjectSchema = projectBaseSchema.extend({
    manpower: zod_1.z.array(requisitions_schema_1.requisitionFieldsSchema).optional().default([]),
});
exports.updateProjectSchema = projectBaseSchema;
exports.toggleProjectActiveSchema = zod_1.z.object({
    is_active: zod_1.z.boolean(),
});
