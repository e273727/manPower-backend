export interface DashboardCounts {
  projects: { total: number; active: number };
  employees: { total: number; active: number };
  open_requisitions: number;
  pending_approvals: number;
}
