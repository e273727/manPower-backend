import { NextFunction, Request, Response } from 'express';
import { badRequest } from '../../errors/httpErrors';
import {
  CreateEmployeeInput,
  CreateTransferInput,
  ExitEmployeeInput,
  ListEmployeesQuery,
  UpdateEmployeeInput,
  UpsertEmployeeSkillInput,
} from './employees.schema';
import {
  createEmployee,
  getEmployeeById,
  listApproverUsers,
  listEmployeeOptions,
  listEmployees,
  processEmployeeExit,
  recordEmployeeTransfer,
  toggleEmployeeActive,
  toggleEmployeeSkillStatus,
  updateEmployee,
  upsertEmployeeSkill,
} from './employees.service';

function parseId(raw: string | string[] | undefined, label: string): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) {
    throw badRequest( `Invalid ${label}.`);
  }
  return n;
}

export async function listEmployeesHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await listEmployees(req.query as unknown as ListEmployeesQuery, req.user!.role_name);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function listEmployeeOptionsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const items = await listEmployeeOptions(req.user!.role_name);
    res.json({ items });
  } catch (err) {
    next(err);
  }
}

export async function listApproverUsersHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const items = await listApproverUsers(req.user!.role_name);
    res.json({ items });
  } catch (err) {
    next(err);
  }
}

export async function getEmployeeHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseId(req.params.id, 'employee ID');
    const employee = await getEmployeeById(id, req.user!.role_name);
    res.json({ employee });
  } catch (err) {
    next(err);
  }
}

export async function createEmployeeHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const employee = await createEmployee(
      req.body as CreateEmployeeInput,
      req.user!.user_id,
      req.user!.role_name,
      req.clientIp,
    );
    res.status(201).json({ employee });
  } catch (err) {
    next(err);
  }
}

export async function updateEmployeeHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseId(req.params.id, 'employee ID');
    const employee = await updateEmployee(
      id,
      req.body as UpdateEmployeeInput,
      req.user!.user_id,
      req.user!.role_name,
      req.clientIp,
    );
    res.json({ employee });
  } catch (err) {
    next(err);
  }
}

export async function toggleEmployeeActiveHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseId(req.params.id, 'employee ID');
    const { is_active } = req.body as { is_active: boolean };
    const employee = await toggleEmployeeActive(
      id,
      is_active,
      req.user!.user_id,
      req.user!.role_name,
      req.clientIp,
    );
    res.json({ employee });
  } catch (err) {
    next(err);
  }
}

export async function exitEmployeeHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseId(req.params.id, 'employee ID');
    const employee = await processEmployeeExit(
      id,
      req.body as ExitEmployeeInput,
      req.user!.user_id,
      req.user!.role_name,
      req.clientIp,
    );
    res.json({ employee });
  } catch (err) {
    next(err);
  }
}

export async function upsertEmployeeSkillHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseId(req.params.id, 'employee ID');
    const skill = await upsertEmployeeSkill(
      id,
      req.body as UpsertEmployeeSkillInput,
      req.user!.user_id,
      req.user!.role_name,
      req.clientIp,
    );
    res.status(201).json({ skill });
  } catch (err) {
    next(err);
  }
}

export async function toggleEmployeeSkillStatusHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const employeeId = parseId(req.params.id, 'employee ID');
    const skillId = parseId(req.params.skillId, 'skill ID');
    const { is_active } = req.body as { is_active: boolean };
    const skill = await toggleEmployeeSkillStatus(
      employeeId,
      skillId,
      is_active,
      req.user!.user_id,
      req.user!.role_name,
      req.clientIp,
    );
    res.json({ skill });
  } catch (err) {
    next(err);
  }
}

export async function createTransferHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseId(req.params.id, 'employee ID');
    const transfer = await recordEmployeeTransfer(
      id,
      req.body as CreateTransferInput,
      req.user!.user_id,
      req.user!.role_name,
      req.clientIp,
    );
    res.status(201).json({ transfer });
  } catch (err) {
    next(err);
  }
}
