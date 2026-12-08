import { AuthUser } from '../../types/express';

export interface AuthResult {
  token: string;
  user: AuthUser;
}
