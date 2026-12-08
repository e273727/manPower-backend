"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toggleRequisitionActiveSchema = exports.decideRequisitionSchema = exports.listRequisitionsQuerySchema = exports.updateRequisitionSchema = exports.createRequisitionSchema = exports.requisitionFieldsSchema = exports.APPROVAL_DECISIONS = exports.REQUISITION_STATUSES = exports.REQUISITION_TYPES = void 0;
const zod_1 = require("zod");
const dateStringSchema = zod_1.z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format.');
exports.REQUISITION_TYPES = ['NEW_HIRE', 'RESHUFFLE'];
exports.REQUISITION_STATUSES = [
    'PENDING_APPROVAL',
    'APPROVED',
    'REJECTED',
    'PARTIALLY_FULFILLED',
    'FULFILLED',
    'CANCELLED',
];
exports.APPROVAL_DECISIONS = ['APPROVED', 'REJECTED'];
exports.requisitionFieldsSchema = zod_1.z.object({
    requisition_type: zod_1.z.enum(exports.REQUISITION_TYPES).default('NEW_HIRE'),
    designation_id: zod_1.z.coerce.number().int().positive('Designation is required.'),
    skill_id: zod_1.z.coerce.number().int().positive('Skill is required.'),
    headcount: zod_1.z.coerce.number().int().min(1, 'Headcount must be at least 1.'),
    required_from: dateStringSchema,
    required_to: dateStringSchema.optional().nullable(),
});
exports.createRequisitionSchema = exports.requisitionFieldsSchema.extend({
    project_id: zod_1.z.coerce.number().int().positive('Project is required.'),
});
exports.updateRequisitionSchema = exports.requisitionFieldsSchema.partial();
exports.listRequisitionsQuerySchema = zod_1.z.object({
    search: zod_1.z.string().trim().optional(),
    project_id: zod_1.z.coerce.number().int().positive().optional(),
    requisition_type: zod_1.z.enum(exports.REQUISITION_TYPES).optional(),
    requisition_status: zod_1.z.enum(exports.REQUISITION_STATUSES).optional(),
    is_active: zod_1.z
        .enum(['true', 'false'])
        .transform((v) => v === 'true')
        .optional(),
    page: zod_1.z.coerce.number().int().min(1).default(1),
    pageSize: zod_1.z.coerce.number().int().min(1).max(100).default(20),
});
exports.decideRequisitionSchema = zod_1.z
    .object({
    decision: zod_1.z.enum(exports.APPROVAL_DECISIONS),
    comments: zod_1.z.string().trim().max(500).optional().nullable(),
})
    .superRefine((val, ctx) => {
    if (val.decision === 'REJECTED' && (!val.comments || val.comments.trim().length === 0)) {
        ctx.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            path: ['comments'],
            message: 'Comments are required when rejecting a requisition.',
        });
    }
});
exports.toggleRequisitionActiveSchema = zod_1.z.object({
    is_active: zod_1.z.boolean(),
});
