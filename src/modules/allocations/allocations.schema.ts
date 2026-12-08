import { z } from 'zod';

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format.');

export const ALLOCATION_STATUSES = ['ALLOCATED', 'RELEASED'] as const;

export const listAllocationsQuerySchema = z.object({
  search: z.string().trim().optional(),
  project_id: z.coerce.number().int().positive().optional(),
  employee_id: z.coerce.number().int().positive().optional(),
  requisition_id: z.coerce.number().int().positive().optional(),
  allocation_status: z.enum(ALLOCATION_STATUSES).optional(),
  is_active: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const eligibleEmployeesQuerySchema = z.object({
  skill_id: z.coerce.number().int().positive().optional(),
  only_matching: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const createAllocationSchema = z.object({
  requisition_id: z.coerce.number().int().positive('Approved requisition is required.'),
  project_id: z.coerce.number().int().positive('Project is required.'),
  employee_id: z.coerce.number().int().positive('Employee is required.'),
  project_role: z.string().trim().min(1, 'Project role is required.').max(100),
  remuneration: z.coerce
    .number()
    .min(0, 'Remuneration cannot be negative.')
    .optional()
    .nullable(),
  allocation_start_date: dateStringSchema,
  allocation_end_date: dateStringSchema.optional().nullable(),
});

export const updateAllocationSchema = z.object({
  project_role: z.string().trim().min(1, 'Project role is required.').max(100).optional(),
  remuneration: z.coerce
    .number()
    .min(0, 'Remuneration cannot be negative.')
    .optional()
    .nullable(),
  allocation_start_date: dateStringSchema.optional(),
  allocation_end_date: dateStringSchema.optional().nullable(),
});

export const releaseAllocationSchema = z.object({
  allocation_end_date: dateStringSchema,
});

export const toggleAllocationActiveSchema = z.object({
  is_active: z.boolean(),
});

export type ListAllocationsQuery = z.infer<typeof listAllocationsQuerySchema>;
export type EligibleEmployeesQuery = z.infer<typeof eligibleEmployeesQuerySchema>;
export type CreateAllocationInput = z.infer<typeof createAllocationSchema>;
export type UpdateAllocationInput = z.infer<typeof updateAllocationSchema>;
export type ReleaseAllocationInput = z.infer<typeof releaseAllocationSchema>;
