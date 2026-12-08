import { NextFunction, Request, Response } from 'express';
import { ListAuditLogsQuery } from './audit.schema';
import { listAuditLogs } from './audit.service';

export async function listAuditLogsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await listAuditLogs(req.query as unknown as ListAuditLogsQuery);
    res.json(result);
  } catch (err) {
    next(err);
  }
}
