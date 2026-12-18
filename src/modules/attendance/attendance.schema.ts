import { z } from 'zod';

export const ATTENDANCE_STATUSES = ['DRAFT', 'SUBMITTED', 'HR_VERIFIED', 'EXPORTED'] as const;

export const attendanceMonthSchema = z
  .string()
  .trim()
  .transform((val) => (/^\d{4}-\d{2}$/.test(val) ? `${val}-01` : val))
  .refine(
    (val) => /^\d{4}-(0[1-9]|1[0-2])-01$/.test(val),
    'Attendance month must be the first day of a month (YYYY-MM or YYYY-MM-01).',
  );

export const listAttendanceSubmissionsQuerySchema = z.object({
  project_id: z.coerce.number().int().positive().optional(),
  attendance_month: attendanceMonthSchema.optional(),
  submission_status: z.enum(ATTENDANCE_STATUSES).optional(),
  is_active: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const createAttendanceSubmissionSchema = z.object({
  project_id: z.coerce.number().int().positive('Project is required.'),
  attendance_month: attendanceMonthSchema,
});

const dayValueSchema = z.coerce
  .number()
  .min(0, 'Days cannot be negative.')
  .max(31, 'Days cannot exceed 31.');

export const attendanceEntryUpdateSchema = z.object({
  entry_id: z.coerce.number().int().positive('Entry ID is required.'),
  days_present: dayValueSchema,
  days_absent: dayValueSchema,
});

export const updateAttendanceEntriesSchema = z.object({
  entries: z.array(attendanceEntryUpdateSchema).min(1, 'At least one attendance entry is required.'),
});

export const exportAttendanceQuerySchema = z.object({
  format: z.enum(['xlsx', 'csv']).default('xlsx'),
});

export const consolidatedExportQuerySchema = z.object({
  attendance_month: attendanceMonthSchema,
  format: z.enum(['xlsx', 'csv']).default('xlsx'),
  scope: z.enum(['all', 'verified_only']).default('all'),
});

export type ListAttendanceSubmissionsQuery = z.infer<typeof listAttendanceSubmissionsQuerySchema>;
export type CreateAttendanceSubmissionInput = z.infer<typeof createAttendanceSubmissionSchema>;
export type UpdateAttendanceEntriesInput = z.infer<typeof updateAttendanceEntriesSchema>;
export type ExportAttendanceQuery = z.infer<typeof exportAttendanceQuerySchema>;
export type ExportAttendanceFormat = ExportAttendanceQuery['format'];
export type ConsolidatedExportQuery = z.infer<typeof consolidatedExportQuerySchema>;
