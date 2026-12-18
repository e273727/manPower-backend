import { z } from 'zod';

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format.');

export const PROJECT_STATUSES = ['PLANNED', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED'] as const;

export const listProjectsQuerySchema = z.object({
  search: z.string().trim().optional(),
  activity_status: z.enum(PROJECT_STATUSES).optional(),
  is_active: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

const projectBaseSchema = z.object({
  project_code: z.string().trim().min(1, 'Project code is required.').max(30),
  project_name: z.string().trim().min(2, 'Project name is required.').max(150),
  project_description: z.string().trim().optional().nullable(),
  project_funded_by: z.string().trim().max(150).optional().nullable(),
  project_fund_allocated: z.coerce
    .number()
    .min(0, 'Allocated fund cannot be negative.')
    .optional()
    .nullable(),
  project_starting_date: dateStringSchema,
  project_ending_date: dateStringSchema.optional().nullable(),
  activity_status: z.enum(PROJECT_STATUSES).default('PLANNED'),
  project_manager_id: z.coerce.number().int().positive('Project Incharge is required.'),
});

export const createProjectSchema = projectBaseSchema.extend({
  activity_status: z.enum(['PLANNED', 'ACTIVE']).optional(),
});

export const updateProjectSchema = projectBaseSchema;

export const toggleProjectActiveSchema = z.object({
  is_active: z.boolean(),
});

export const assignProjectManagerSchema = z.object({
  project_manager_id: z.coerce.number().int().positive('Project Incharge is required.'),
});

export const listProjectDocumentsQuerySchema = z.object({
  is_active: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const toggleProjectDocumentActiveSchema = z.object({
  is_active: z.boolean(),
});

export type ListProjectsQuery = z.infer<typeof listProjectsQuerySchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type ListProjectDocumentsQuery = z.infer<typeof listProjectDocumentsQuerySchema>;
