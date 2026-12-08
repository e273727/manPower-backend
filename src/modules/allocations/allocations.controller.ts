import { NextFunction, Request, Response } from 'express';
import { badRequest } from '../../errors/httpErrors';
import {
  CreateAllocationInput,
  EligibleEmployeesQuery,
  ListAllocationsQuery,
  ReleaseAllocationInput,
  UpdateAllocationInput,
} from './allocations.schema';
import {
  createAllocation,
  getAllocationById,
  listAllocations,
  listEligibleEmployees,
  releaseAllocation,
  toggleAllocationActive,
  updateAllocation,
} from './allocations.service';

function parseId(raw: string | string[] | undefined): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) {
    throw badRequest('Invalid allocation ID.');
  }
  return n;
}

export async function listEligibleEmployeesHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const items = await listEligibleEmployees(req.query as unknown as EligibleEmployeesQuery);
    res.json({ items });
  } catch (err) {
    next(err);
  }
}

export async function listAllocationsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await listAllocations(req.query as unknown as ListAllocationsQuery, req.user!);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getAllocationHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const allocation = await getAllocationById(parseId(req.params.id), req.user!);
    res.json({ allocation });
  } catch (err) {
    next(err);
  }
}

export async function createAllocationHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const allocation = await createAllocation(req.body as CreateAllocationInput, req.user!, req.clientIp);
    res.status(201).json({ allocation });
  } catch (err) {
    next(err);
  }
}

export async function updateAllocationHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const allocation = await updateAllocation(
      parseId(req.params.id),
      req.body as UpdateAllocationInput,
      req.user!,
      req.clientIp,
    );
    res.json({ allocation });
  } catch (err) {
    next(err);
  }
}

export async function releaseAllocationHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const allocation = await releaseAllocation(
      parseId(req.params.id),
      req.body as ReleaseAllocationInput,
      req.user!,
      req.clientIp,
    );
    res.json({ allocation });
  } catch (err) {
    next(err);
  }
}

export async function toggleAllocationActiveHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { is_active } = req.body as { is_active: boolean };
    const allocation = await toggleAllocationActive(
      parseId(req.params.id),
      is_active,
      req.user!,
      req.clientIp,
    );
    res.json({ allocation });
  } catch (err) {
    next(err);
  }
}
