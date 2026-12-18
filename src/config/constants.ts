export const ROLES = {
  SUPER_ADMIN: 'Super Admin',
  HR_MANAGER: 'HR Manager',
  PROJECT_MANAGER: 'Project Manager',
} as const;

export const ALLOWED_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.HR_MANAGER,
  ROLES.PROJECT_MANAGER,
] as const;

export const PROJECT_INCHARGE_DESIGNATION_NAMES = ['Project Manager', 'Project Incharge'] as const;

export const EMPLOYEE_ACTIVITY_STATUSES = ['ACTIVE', 'RESIGNED', 'TERMINATED'] as const;

export const PROJECT_ACTIVITY_STATUSES = [
  'PLANNED',
  'ACTIVE',
  'ON_HOLD',
  'COMPLETED',
  'CANCELLED',
] as const;

export const AUDIT_ACTION_TYPES = ['INSERT', 'UPDATE', 'DELETE', 'SOFT_DELETE'] as const;

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export const MONTHLY_PAID_LEAVE_ALLOWANCE = 2;
