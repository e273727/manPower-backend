import { NextFunction, Request, Response } from 'express';
import { badRequest } from '../../errors/httpErrors';
import {
  CreateRequisitionInput,
  DecideRequisitionInput,
  ListRequisitionsQuery,
  UpdateRequisitionInput,
} from './requisitions.schema';
import {
  cancelRequisition,
  createRequisition,
  decideRequisition,
  getRequisitionApprovals,
  getRequisitionById,
  listRequisitions,
  toggleRequisitionActive,
  updateRequisition,
} from './requisitions.service';

function parseId(raw: string | string[] | undefined): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) {
    throw badRequest('Invalid requisition ID.');
  }
  return n;
}

export async function listRequisitionsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await listRequisitions(req.query as unknown as ListRequisitionsQuery, req.user!);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getRequisitionHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const requisition = await getRequisitionById(parseId(req.params.id), req.user!);
    res.json({ requisition });
  } catch (err) {
    next(err);
  }
}

export async function createRequisitionHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const requisition = await createRequisition(req.body as CreateRequisitionInput, req.user!, req.clientIp);
    res.status(201).json({ requisition });
  } catch (err) {
    next(err);
  }
}

export async function updateRequisitionHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const requisition = await updateRequisition(
      parseId(req.params.id),
      req.body as UpdateRequisitionInput,
      req.user!,
      req.clientIp,
    );
    res.json({ requisition });
  } catch (err) {
    next(err);
  }
}

export async function cancelRequisitionHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const requisition = await cancelRequisition(parseId(req.params.id), req.user!, req.clientIp);
    res.json({ requisition });
  } catch (err) {
    next(err);
  }
}

export async function decideRequisitionHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const requisition = await decideRequisition(
      parseId(req.params.id),
      req.body as DecideRequisitionInput,
      req.user!,
      req.clientIp,
    );
    res.json({ requisition });
  } catch (err) {
    next(err);
  }
}

export async function getRequisitionApprovalsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const items = await getRequisitionApprovals(parseId(req.params.id), req.user!);
    res.json({ items });
  } catch (err) {
    next(err);
  }
}

export async function toggleRequisitionActiveHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { is_active } = req.body as { is_active: boolean };
    const requisition = await toggleRequisitionActive(
      parseId(req.params.id),
      is_active,
      req.user!,
      req.clientIp,
    );
    res.json({ requisition });
  } catch (err) {
    next(err);
  }
}
