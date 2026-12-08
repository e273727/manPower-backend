import { z } from 'zod';

export const listAuditLogsQuerySchema = z.object({
  search: z.string().trim().optional(),
  table_name: z.string().trim().optional(),
  action_type: z.enum(['INSERT', 'UPDATE', 'DELETE', 'SOFT_DELETE']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export type ListAuditLogsQuery = z.infer<typeof listAuditLogsQuerySchema>;
