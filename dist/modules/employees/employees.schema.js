"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createTransferSchema = exports.toggleEmployeeActiveSchema = exports.toggleEmployeeSkillSchema = exports.upsertEmployeeSkillSchema = exports.exitOrDeactivateEmployeeSchema = exports.updateEmployeeSchema = exports.createEmployeeSchema = exports.listEmployeesQuerySchema = void 0;
const zod_1 = require("zod");
const dateStringSchema = zod_1.z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format.');
exports.listEmployeesQuerySchema = zod_1.z.object({
    search: zod_1.z.string().trim().optional(),
    unit_id: zod_1.z.coerce.number().int().positive().optional(),
    designation_id: zod_1.z.coerce.number().int().positive().optional(),
    activity_status: zod_1.z.enum(['ACTIVE', 'RESIGNED', 'TERMINATED']).optional(),
    is_active: zod_1.z
        .enum(['true', 'false'])
        .transform((v) => v === 'true')
        .optional(),
    page: zod_1.z.coerce.number().int().min(1).default(1),
    pageSize: zod_1.z.coerce.number().int().min(1).max(100).default(20),
});
exports.createEmployeeSchema = zod_1.z.object({
    employee_code: zod_1.z.string().trim().min(1, 'Employee code is required.').max(30),
    employee_name: zod_1.z.string().trim().min(2, 'Employee name is required.').max(150),
    employee_email: zod_1.z.string().trim().email('Enter a valid corporate email.').max(150),
    employee_higher_education: zod_1.z.string().trim().max(150).optional().nullable(),
    employee_telephone: zod_1.z.string().trim().max(15).optional().nullable(),
    employee_dob: dateStringSchema.optional().nullable(),
    designation_id: zod_1.z.coerce.number().int().positive('Designation is required.'),
    unit_id: zod_1.z.coerce.number().int().positive('Unit is required.'),
    employee_joining_date: dateStringSchema,
});
exports.updateEmployeeSchema = zod_1.z.object({
    employee_code: zod_1.z.string().trim().min(1).max(30),
    employee_name: zod_1.z.string().trim().min(2).max(150),
    employee_email: zod_1.z.string().trim().email().max(150),
    employee_higher_education: zod_1.z.string().trim().max(150).optional().nullable(),
    employee_telephone: zod_1.z.string().trim().max(15).optional().nullable(),
    employee_dob: dateStringSchema.optional().nullable(),
    designation_id: zod_1.z.coerce.number().int().positive(),
    unit_id: zod_1.z.coerce.number().int().positive(),
    employee_joining_date: dateStringSchema,
    employee_activity_status: zod_1.z.enum(['ACTIVE', 'RESIGNED', 'TERMINATED']),
    exit_date: dateStringSchema.optional().nullable(),
});
exports.exitOrDeactivateEmployeeSchema = zod_1.z.object({
    employee_activity_status: zod_1.z.enum(['RESIGNED', 'TERMINATED']),
    exit_date: dateStringSchema,
});
exports.upsertEmployeeSkillSchema = zod_1.z.object({
    skill_id: zod_1.z.coerce.number().int().positive('Skill is required.'),
    year_of_experience: zod_1.z.coerce
        .number()
        .min(0, 'Experience must be at least 0.')
        .max(60, 'Experience cannot exceed 60 years.'),
});
exports.toggleEmployeeSkillSchema = zod_1.z.object({
    is_active: zod_1.z.boolean(),
});
exports.toggleEmployeeActiveSchema = zod_1.z.object({
    is_active: zod_1.z.boolean(),
});
exports.createTransferSchema = zod_1.z.object({
    to_unit_id: zod_1.z.coerce.number().int().positive('Target unit is required.'),
    to_designation_id: zod_1.z.coerce.number().int().positive('Target designation is required.'),
    effective_date: dateStringSchema,
    transfer_reason: zod_1.z.string().trim().max(255).optional().nullable(),
    approved_by: zod_1.z.coerce.number().int().positive('Approver is required.'),
});
