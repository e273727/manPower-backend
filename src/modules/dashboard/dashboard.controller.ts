import { NextFunction, Request, Response } from 'express';
import { getDashboardCounts } from './dashboard.service';

export async function getDashboardCountsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const counts = await getDashboardCounts(req.user!);
    res.json({ counts });
  } catch (err) {
    next(err);
  }
}
