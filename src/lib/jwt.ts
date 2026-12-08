import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { RoleName } from '../types/express';

export interface AccessTokenPayload {
  sub: number;
  role_id: number;
  role_name: RoleName;
}

export function signAccessToken(payload: AccessTokenPayload): string {
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign(payload, env.JWT_SECRET, options);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, env.JWT_SECRET) as unknown as AccessTokenPayload;
}
