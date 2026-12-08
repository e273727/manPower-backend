export interface AuditLogItem {
  audit_id: string;
  table_name: string;
  record_id: number;
  action_type: string;
  old_values: unknown;
  new_values: unknown;
  changed_by: number | null;
  changed_by_user: {
    user_id: number;
    username: string;
    employee: { employee_name: string };
  } | null;
  changed_at: Date;
  ip_address: string | null;
}
