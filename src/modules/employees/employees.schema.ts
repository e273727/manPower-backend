import { z } from 'zod';
import { dateStringSchema } from '../../lib/date';

function validateGuardianDetails(
  data: { guardian_name?: string | null; guardian_relationship?: string | null },
  ctx: z.RefinementCtx,
) {
  const hasGuardianName = Boolean(data.guardian_name?.trim());
  const hasGuardianRelationship = Boolean(data.guardian_relationship?.trim());

  if (hasGuardianName && !hasGuardianRelationship) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['guardian_relationship'],
      message: 'Relationship is required when a guardian name is provided.',
    });
  }

  if (hasGuardianRelationship && !hasGuardianName) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['guardian_name'],
      message: 'Guardian name is required when a relationship is provided.',
    });
  }
}

function validateGuardianUpdateDetails(
  data: { guardian_name?: string | null; guardian_relationship?: string | null },
  ctx: z.RefinementCtx,
) {
  const hasGuardianNameField = data.guardian_name !== undefined;
  const hasGuardianRelationshipField = data.guardian_relationship !== undefined;

  if (hasGuardianNameField !== hasGuardianRelationshipField) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: [hasGuardianNameField ? 'guardian_relationship' : 'guardian_name'],
      message: 'Guardian name and relationship must be updated together.',
    });
    return;
  }

  validateGuardianDetails(data, ctx);
}

const indianPhoneSchema = z
  .string()
  .trim()
  .max(15, 'Telephone number must be 15 characters or fewer.')
  .refine(
    (v) => v === '' || /^(?:\+91[\s-]?)?[6-9]\d{9}$/.test(v),
    'Enter a valid Indian mobile number (e.g. +91 9876543210 or 9876543210).',
  )
  .optional()
  .nullable();

const requiredAadhaarSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/\s+/g, ''))
  .refine((v) => /^\d{12}$/.test(v), 'Enter a valid 12-digit Aadhaar number.');

const requiredPanSchema = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase())
  .refine((v) => /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(v), 'Enter a valid 10-character PAN (e.g. ABCDE1234F).');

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

export const additionalQualificationSchema = z.object({
  education_id: z.coerce.number().int().positive('Invalid education qualification.').optional().nullable(),
  specialization: z.string().trim().max(100, 'Specialization must be 100 characters or fewer.').optional().nullable(),
  custom_name: z.string().trim().max(150, 'Qualification name must be 150 characters or fewer.').optional().nullable(),
});

export const createEmployeeSchema = z.object({
  employee_code: z.string().trim().min(1).max(30).optional(),
  employee_name: z.string().trim().min(2, 'Employee name is required.').max(150),
  employee_email: z.string().trim().email('Enter a valid email.').max(150),
  education_id: z.coerce.number().int().positive('Invalid education qualification.').optional().nullable(),
  education_specialization: z.string().trim().max(100, 'Specialization must be 100 characters or fewer.').optional().nullable(),
  employee_higher_education: z.string().trim().max(150).optional().nullable(),
  additional_qualifications: z
    .array(additionalQualificationSchema)
    .max(2, 'You can add up to 2 additional qualifications.')
    .optional(),
  gender_id: z.coerce.number().int().positive('Invalid gender.').optional().nullable(),
  employee_address: z.string().trim().max(500, 'Address must be 500 characters or fewer.').optional().nullable(),
  address_line_1: z.string().trim().max(255, 'Address line 1 must be 255 characters or fewer.').optional().nullable(),
  address_line_2: z.string().trim().max(255, 'Address line 2 must be 255 characters or fewer.').optional().nullable(),
  pincode_id: z.coerce.number().int().positive('Invalid PIN code.').optional().nullable(),
  district_id: z.coerce.number().int().positive('Invalid district.').optional().nullable(),
  state_id: z.coerce.number().int().positive('Invalid state.').optional().nullable(),
  guardian_name: z.string().trim().max(150, 'Guardian name must be 150 characters or fewer.').optional().nullable(),
  guardian_relationship: z.string().trim().max(100, 'Relationship must be 100 characters or fewer.').optional().nullable(),
  aadhaar_number: requiredAadhaarSchema,
  pan_number: requiredPanSchema,
  employee_telephone: indianPhoneSchema,
  emergency_contact_number: indianPhoneSchema,
  employee_dob: dateStringSchema.optional().nullable(),
  job_posting_location: z.string().trim().max(150, 'Job posting location must be 150 characters or fewer.').optional().nullable(),
  designation_id: z.coerce.number().int().positive('Designation is required.'),
  designation_responsibility: z.string().trim().max(500, 'Designation responsibility must be 500 characters or fewer.').optional().nullable(),
  unit_id: z.coerce.number().int().positive('Unit is required.'),
  employment_type: z.enum(['PROJECT_STAFF', 'VISITING_FACULTY']).optional(),
  employee_joining_date: dateStringSchema,
  contract_end_date: dateStringSchema.optional().nullable(),
  skills: z.array(upsertEmployeeSkillSchema).optional().default([]),
}).superRefine(validateGuardianDetails);

export const updateEmployeeSchema = z.object({
  employee_code: z.string().trim().min(1).max(30).optional(),
  employee_name: z.string().trim().min(2).max(150),
  employee_email: z.string().trim().email().max(150),
  education_id: z.coerce.number().int().positive('Invalid education qualification.').optional().nullable(),
  education_specialization: z.string().trim().max(100, 'Specialization must be 100 characters or fewer.').optional().nullable(),
  employee_higher_education: z.string().trim().max(150).optional().nullable(),
  additional_qualifications: z
    .array(additionalQualificationSchema)
    .max(2, 'You can add up to 2 additional qualifications.')
    .optional(),
  gender_id: z.coerce.number().int().positive('Invalid gender.').optional().nullable(),
  employee_address: z.string().trim().max(500, 'Address must be 500 characters or fewer.').optional().nullable(),
  address_line_1: z.string().trim().max(255, 'Address line 1 must be 255 characters or fewer.').optional().nullable(),
  address_line_2: z.string().trim().max(255, 'Address line 2 must be 255 characters or fewer.').optional().nullable(),
  pincode_id: z.coerce.number().int().positive('Invalid PIN code.').optional().nullable(),
  district_id: z.coerce.number().int().positive('Invalid district.').optional().nullable(),
  state_id: z.coerce.number().int().positive('Invalid state.').optional().nullable(),
  guardian_name: z.string().trim().max(150, 'Guardian name must be 150 characters or fewer.').optional().nullable(),
  guardian_relationship: z.string().trim().max(100, 'Relationship must be 100 characters or fewer.').optional().nullable(),
  aadhaar_number: requiredAadhaarSchema,
  pan_number: requiredPanSchema,
  employee_telephone: indianPhoneSchema,
  emergency_contact_number: indianPhoneSchema,
  employee_dob: dateStringSchema.optional().nullable(),
  job_posting_location: z.string().trim().max(150, 'Job posting location must be 150 characters or fewer.').optional().nullable(),
  designation_id: z.coerce.number().int().positive(),
  designation_responsibility: z.string().trim().max(500, 'Designation responsibility must be 500 characters or fewer.').optional().nullable(),
  unit_id: z.coerce.number().int().positive(),
  employment_type: z.enum(['PROJECT_STAFF', 'VISITING_FACULTY']).optional(),
  employee_joining_date: dateStringSchema,
  contract_end_date: dateStringSchema.optional().nullable(),
  employee_activity_status: z.enum(['ACTIVE', 'RESIGNED', 'TERMINATED']),
  exit_date: dateStringSchema.optional().nullable(),
}).superRefine(validateGuardianUpdateDetails);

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
