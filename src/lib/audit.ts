import { Prisma } from '@prisma/client';

export type AuditActionType = 'INSERT' | 'UPDATE' | 'DELETE' | 'SOFT_DELETE';

type DbClient = Prisma.TransactionClient;

function sanitizeSnapshot(value: Record<string, unknown> | null | undefined): Prisma.InputJsonValue | typeof Prisma.JsonNull | undefined {
  if (value === undefined) return undefined;
  if (value === null) return Prisma.JsonNull;

  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    if (k === 'password_hash' || k === 'password') continue;
    if (v instanceof Date) {
      clean[k] = v.toISOString();
    } else if (typeof v === 'bigint') {
      clean[k] = v.toString();
    } else {
      clean[k] = v;
    }
  }
  return clean as Prisma.InputJsonValue;
}

export interface WriteAuditParams {
  tableName: string;
  recordId: number;
  actionType: AuditActionType;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  changedBy?: number | null;
  ipAddress?: string | null;
}

export async function writeAuditLog(tx: DbClient, params: WriteAuditParams): Promise<void> {
  await tx.auditLog.create({
    data: {
      table_name: params.tableName,
      record_id: params.recordId,
      action_type: params.actionType,
      old_values: sanitizeSnapshot(params.oldValues),
      new_values: sanitizeSnapshot(params.newValues),
      changed_by: params.changedBy ?? null,
      ip_address: params.ipAddress ? params.ipAddress.slice(0, 45) : null,
    },
  });
}
