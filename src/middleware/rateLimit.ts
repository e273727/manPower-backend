import { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError';

interface Bucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter(options: { windowMs: number; max: number }) {
  const buckets = new Map<string, Bucket>();

  return (req: Request, _res: Response, next: NextFunction): void => {
    const key = req.ip || 'unknown';
    const now = Date.now();
    const existing = buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    if (existing.count >= options.max) {
      next(new AppError(429, 'Too many requests. Please try again shortly.'));
      return;
    }

    existing.count += 1;
    next();
  };
}

export const authRateLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 30 });
export const apiRateLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 200 });
