import { z } from 'zod';

export const MASTER_TYPES = [
  'departments',
  'units',
  'designations',
  'skills',
  'educations',
  'roles',
] as const;
export type MasterType = (typeof MASTER_TYPES)[number];

export const masterTypeParamSchema = z.object({
  type: z.enum(MASTER_TYPES),
});

export const listMastersQuerySchema = z.object({
  search: z.string().trim().optional(),
  is_active: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  department_id: z.coerce.number().int().positive().optional(),
});

export const createDepartmentSchema = z.object({
  name: z.string().trim().min(2, 'Department name is required.').max(100),
});

export const createUnitSchema = z.object({
  name: z.string().trim().min(2, 'Unit name is required.').max(100),
  department_id: z.coerce.number().int().positive('Department is required.'),
});

export const createDesignationSchema = z.object({
  name: z.string().trim().min(2, 'Designation name is required.').max(100),
});

export const createSkillSchema = z.object({
  name: z.string().trim().min(1, 'Skill name is required.').max(100),
});

export const createEducationSchema = z.object({
  name: z.string().trim().min(2, 'Education name is required.').max(100),
});

export const createRoleSchema = z.object({
  name: z.enum(['Super Admin', 'HR Manager', 'Project Manager'], {
    errorMap: () => ({ message: 'Only Super Admin, HR Manager, or Project Incharge roles are permitted.' }),
  }),
});

export const toggleMasterStatusSchema = z.object({
  is_active: z.boolean(),
});

export type ListMastersQuery = z.infer<typeof listMastersQuerySchema>;
