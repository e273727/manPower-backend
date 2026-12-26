import { NextFunction, Request, Response } from 'express';
import { badRequest } from '../../errors/httpErrors';
import {
  ConsolidatedExportQuery,
  CreateAttendanceSubmissionInput,
  ExportAttendanceQuery,
  ListAttendanceSubmissionsQuery,
  UpdateAttendanceEntriesInput,
} from './attendance.schema';
import {
  createAttendanceSubmission,
  deleteDraftAttendanceSubmission,
  exportAttendanceSubmission,
  exportConsolidatedAttendance,
  getAttendanceSubmissionById,
  listAttendanceSubmissions,
  submitAttendanceSubmission,
  syncDraftAttendanceEntries,
  updateAttendanceEntries,
  verifyAttendanceSubmission,
} from './attendance.service';

function parseId(raw: string | string[] | undefined): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) {
    throw badRequest('Invalid submission ID.');
  }
  return n;
}

export async function listAttendanceSubmissionsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await listAttendanceSubmissions(
      req.query as unknown as ListAttendanceSubmissionsQuery,
      req.user!,
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getAttendanceSubmissionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const submission = await getAttendanceSubmissionById(parseId(req.params.id), req.user!);
    res.json({ submission });
  } catch (err) {
    next(err);
  }
}

export async function createAttendanceSubmissionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const submission = await createAttendanceSubmission(
      req.body as CreateAttendanceSubmissionInput,
      req.user!,
      req.clientIp,
    );
    res.status(201).json({ submission });
  } catch (err) {
    next(err);
  }
}

export async function syncDraftAttendanceEntriesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const submission = await syncDraftAttendanceEntries(
      parseId(req.params.id),
      req.user!,
      req.clientIp,
    );
    res.json({ submission });
  } catch (err) {
    next(err);
  }
}

export async function updateAttendanceEntriesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const submission = await updateAttendanceEntries(
      parseId(req.params.id),
      req.body as UpdateAttendanceEntriesInput,
      req.user!,
      req.clientIp,
    );
    res.json({ submission });
  } catch (err) {
    next(err);
  }
}

export async function deleteDraftAttendanceSubmissionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await deleteDraftAttendanceSubmission(
      parseId(req.params.id),
      req.user!,
      req.clientIp,
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function submitAttendanceSubmissionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const submission = await submitAttendanceSubmission(
      parseId(req.params.id),
      req.user!,
      req.clientIp,
    );
    res.json({ submission });
  } catch (err) {
    next(err);
  }
}

export async function verifyAttendanceSubmissionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const submission = await verifyAttendanceSubmission(
      parseId(req.params.id),
      req.user!,
      req.clientIp,
    );
    res.json({ submission });
  } catch (err) {
    next(err);
  }
}

export async function exportAttendanceSubmissionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as unknown as ExportAttendanceQuery;
    const { filename, contentType, body } = await exportAttendanceSubmission(
      parseId(req.params.id),
      req.user!,
      req.clientIp,
      query.format,
    );
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(body);
  } catch (err) {
    next(err);
  }
}

export async function exportConsolidatedAttendanceHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as unknown as ConsolidatedExportQuery;
    const { filename, contentType, body } = await exportConsolidatedAttendance(query, req.user!);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(body);
  } catch (err) {
    next(err);
  }
}
