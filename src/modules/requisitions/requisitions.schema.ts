import { z } from 'zod';

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format.');

export const REQUISITION_TYPES = ['NEW_HIRE', 'RESHUFFLE'] as const;

export const REQUISITION_STATUSES = [
  'PENDING_APPROVAL',
  'APPROVED',
  'REJECTED',
  'PARTIALLY_FULFILLED',
  'FULFILLED',
  'CANCELLED',
] as const;

export const APPROVAL_DECISIONS = ['APPROVED', 'REJECTED'] as const;

export const requisitionFieldsSchema = z.object({
  requisition_type: z.enum(REQUISITION_TYPES).default('NEW_HIRE'),
  designation_id: z.coerce.number().int().positive('Designation is required.'),
  skill_id: z.coerce.number().int().positive('Skill is required.'),
  headcount: z.coerce.number().int().min(1, 'Headcount must be at least 1.'),
  required_from: dateStringSchema,
  required_to: dateStringSchema.optional().nullable(),
});

export const createRequisitionSchema = requisitionFieldsSchema.extend({
  project_id: z.coerce.number().int().positive('Project is required.'),
});

export const updateRequisitionSchema = requisitionFieldsSchema.partial();

export const listRequisitionsQuerySchema = z.object({
  search: z.string().trim().optional(),
  project_id: z.coerce.number().int().positive().optional(),
  requisition_type: z.enum(REQUISITION_TYPES).optional(),
  requisition_status: z.enum(REQUISITION_STATUSES).optional(),
  is_active: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const decideRequisitionSchema = z
  .object({
    decision: z.enum(APPROVAL_DECISIONS),
    comments: z.string().trim().max(500).optional().nullable(),
  })
  .superRefine((val, ctx) => {
    if (val.decision === 'REJECTED' && (!val.comments || val.comments.trim().length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['comments'],
        message: 'Comments are required when rejecting a requisition.',
      });
    }
  });

export const toggleRequisitionActiveSchema = z.object({
  is_active: z.boolean(),
});

export type RequisitionFieldsInput = z.infer<typeof requisitionFieldsSchema>;
export type CreateRequisitionInput = z.infer<typeof createRequisitionSchema>;
export type UpdateRequisitionInput = z.infer<typeof updateRequisitionSchema>;
export type ListRequisitionsQuery = z.infer<typeof listRequisitionsQuerySchema>;
export type DecideRequisitionInput = z.infer<typeof decideRequisitionSchema>;
