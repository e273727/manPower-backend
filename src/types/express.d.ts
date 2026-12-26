export type RoleName = 'Super Admin' | 'HR Manager' | 'Project Incharge';

export interface AuthUser {
  user_id: number;
  employee_id: number;
  role_id: number;
  role_name: RoleName;
  username: string;
  employee_name: string;
  employee_email: string | null;
  must_change_password?: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      clientIp?: string;
      requestId?: string;
    }
  }
}
