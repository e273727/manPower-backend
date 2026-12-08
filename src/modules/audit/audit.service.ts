import { Prisma } from '@prisma/client';
import { normalizePagination } from '../../lib/pagination';
import { auditRepository } from './audit.repository';
import { ListAuditLogsQuery } from './audit.schema';
import { AuditLogItem } from './audit.types';

export async function listAuditLogs(query: ListAuditLogsQuery) {
  const where: Prisma.AuditLogWhereInput = {};

  if (query.table_name) where.table_name = query.table_name;
  if (query.action_type) where.action_type = query.action_type;

  if (query.search) {
    const numericId = Number(query.search);
    where.OR = [
      { table_name: { contains: query.search, mode: 'insensitive' } },
      { ip_address: { contains: query.search, mode: 'insensitive' } },
      { changedByUser: { username: { contains: query.search, mode: 'insensitive' } } },
      ...(Number.isInteger(numericId) && numericId > 0 ? [{ record_id: numericId }] : []),
    ];
  }

  const { page, pageSize, skip } = normalizePagination(query.page, query.pageSize);
  const [rows, total] = await auditRepository.findMany(where, skip, pageSize);

  const items: AuditLogItem[] = rows.map((row) => ({
    audit_id: row.audit_id.toString(),
    table_name: row.table_name,
    record_id: row.record_id,
    action_type: row.action_type,
    old_values: row.old_values,
    new_values: row.new_values,
    changed_by: row.changed_by,
    changed_by_user: row.changedByUser,
    changed_at: row.changed_at,
    ip_address: row.ip_address,
  }));

  return { items, total, page, pageSize };
}
