import { z } from 'zod';

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format.');

export const listEmployeeOptionsQuerySchema = z.object({
  project_incharge: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const listEmployeesQuerySchema = z.object({
  search: z.string().trim().optional(),
  unit_id: z.coerce.number().int().positive().optional(),
  designation_id: z.coerce.number().int().positive().optional(),
  activity_status: z.enum(['ACTIVE', 'RESIGNED', 'TERMINATED']).optional(),
  is_active: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const upsertEmployeeSkillSchema = z.object({
  skill_id: z.coerce.number().int().positive('Skill is required.'),
  year_of_experience: z.coerce
    .number()
    .min(0, 'Experience must be at least 0.')
    .max(60, 'Experience cannot exceed 60 years.'),
});

export const createEmployeeSchema = z.object({
  employee_code: z.string().trim().min(1, 'Employee code is required.').max(30),
  employee_name: z.string().trim().min(2, 'Employee name is required.').max(150),
  employee_email: z.string().trim().email('Enter a valid email.').max(150),
  education_id: z.coerce.number().int().positive('Invalid education qualification.').optional().nullable(),
  education_specialization: z.string().trim().max(100, 'Specialization must be 100 characters or fewer.').optional().nullable(),
  employee_higher_education: z.string().trim().max(150).optional().nullable(),
  employee_telephone: z.string().trim().max(15).optional().nullable(),
  employee_dob: dateStringSchema.optional().nullable(),
  job_posting_location: z.string().trim().max(150, 'Job posting location must be 150 characters or fewer.').optional().nullable(),
  designation_id: z.coerce.number().int().positive('Designation is required.'),
  unit_id: z.coerce.number().int().positive('Unit is required.'),
  employee_joining_date: dateStringSchema,
  contract_end_date: dateStringSchema.optional().nullable(),
  skills: z.array(upsertEmployeeSkillSchema).optional().default([]),
});

export const updateEmployeeSchema = z.object({
  employee_code: z.string().trim().min(1).max(30),
  employee_name: z.string().trim().min(2).max(150),
  employee_email: z.string().trim().email().max(150),
  education_id: z.coerce.number().int().positive('Invalid education qualification.').optional().nullable(),
  education_specialization: z.string().trim().max(100, 'Specialization must be 100 characters or fewer.').optional().nullable(),
  employee_higher_education: z.string().trim().max(150).optional().nullable(),
  employee_telephone: z.string().trim().max(15).optional().nullable(),
  employee_dob: dateStringSchema.optional().nullable(),
  job_posting_location: z.string().trim().max(150, 'Job posting location must be 150 characters or fewer.').optional().nullable(),
  designation_id: z.coerce.number().int().positive(),
  unit_id: z.coerce.number().int().positive(),
  employee_joining_date: dateStringSchema,
  contract_end_date: dateStringSchema.optional().nullable(),
  employee_activity_status: z.enum(['ACTIVE', 'RESIGNED', 'TERMINATED']),
  exit_date: dateStringSchema.optional().nullable(),
});

export const exitOrDeactivateEmployeeSchema = z.object({
  employee_activity_status: z.enum(['RESIGNED', 'TERMINATED']),
  exit_date: dateStringSchema,
});

export const toggleEmployeeSkillSchema = z.object({
  is_active: z.boolean(),
});

export const toggleEmployeeActiveSchema = z.object({
  is_active: z.boolean(),
});

export const extendContractSchema = z.object({
  new_contract_end_date: dateStringSchema,
  extension_months: z.coerce.number().int().min(1).max(120).optional().nullable(),
  extension_reason: z.string().trim().max(255).optional().nullable(),
});

export type ListEmployeeOptionsQuery = z.infer<typeof listEmployeeOptionsQuerySchema>;
export type ListEmployeesQuery = z.infer<typeof listEmployeesQuerySchema>;
export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
export type ExitEmployeeInput = z.infer<typeof exitOrDeactivateEmployeeSchema>;
export type UpsertEmployeeSkillInput = z.infer<typeof upsertEmployeeSkillSchema>;
export type ExtendContractInput = z.infer<typeof extendContractSchema>;
