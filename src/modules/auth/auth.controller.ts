import { NextFunction, Request, Response } from 'express';
import { env } from '../../config/env';
import { LoginInput } from './auth.schema';
import { authenticateUser } from './auth.service';

export async function loginHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { token, user } = await authenticateUser(req.body as LoginInput);

    res.cookie(env.COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
      secure: env.NODE_ENV === 'production',
      path: '/',
      maxAge: 8 * 60 * 60 * 1000,
    });

    res.json({ user });
  } catch (err) {
    next(err);
  }
}

export function logoutHandler(_req: Request, res: Response): void {
  res.clearCookie(env.COOKIE_NAME, {
    httpOnly: true,
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
  });
  res.json({ message: 'Signed out.' });
}

export function meHandler(req: Request, res: Response): void {
  res.json({ user: req.user });
}
