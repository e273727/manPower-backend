import { Prisma } from '@prisma/client';
import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../errors/AppError';
import { logger } from '../lib/logger';

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      ...(err.details !== undefined ? { details: err.details } : {}),
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation failed.',
      details: err.flatten().fieldErrors,
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res.status(409).json({
        error: 'A record with this unique value already exists.',
        details: err.meta,
      });
      return;
    }
    if (err.code === 'P2003') {
      res.status(400).json({
        error: 'Operation blocked by a related record reference.',
      });
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({
        error: 'Requested record was not found.',
      });
      return;
    }
    if (
      err.code === 'P2010' &&
      JSON.stringify(err.meta ?? {}).includes('excl_proj_alloc_no_overlap')
    ) {
      res.status(409).json({
        error: 'Employee already allocated to this project for overlapping dates.',
      });
      return;
    }
  }

  const errMsg = err instanceof Error ? err.message : String(err);
  const errCode = (err as { code?: string })?.code;
  if (
    errCode === '23P01' ||
    errMsg.includes('excl_proj_alloc_no_overlap') ||
    errMsg.includes('conflicting key value violates exclusion constraint')
  ) {
    res.status(409).json({
      error: 'Employee already allocated to this project for overlapping dates.',
    });
    return;
  }

  if (errMsg.includes('duplicate key value violates unique constraint')) {
    res.status(409).json({
      error: 'A record with this unique value already exists (case-insensitive match).',
    });
    return;
  }

  logger.error('Unhandled API error', { requestId: req.requestId, error: errMsg });
  res.status(500).json({
    error: 'Internal server error.',
  });
}
