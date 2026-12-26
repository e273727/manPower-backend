import { NextFunction, Request, Response } from 'express';
import { badRequest } from '../../errors/httpErrors';
import {
  CreateProjectInchargeUserInput,
  CreateUserInput,
  ListUsersQuery,
  UpdateUserRoleInput,
  UpdateUserStatusInput,
} from './users.schema';
import {
  createProjectInchargeUser,
  createUser,
  listUnlinkedEmployees,
  listUsers,
  updateUserRole,
  updateUserStatus,
} from './users.service';

export async function listUsersHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await listUsers(req.query as unknown as ListUsersQuery);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function listUnlinkedEmployeesHandler(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const items = await listUnlinkedEmployees();
    res.json({ items });
  } catch (err) {
    next(err);
  }
}

export async function createUserHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await createUser(req.body as CreateUserInput, req.user!.user_id, req.clientIp);
    res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
}

export async function createProjectInchargeUserHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await createProjectInchargeUser(
      req.body as CreateProjectInchargeUserInput,
      req.user!.user_id,
      req.clientIp,
    );
    res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
}

export async function updateUserRoleHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = Number(req.params.id);
    if (!Number.isInteger(userId) || userId <= 0) {
      throw badRequest('Invalid user ID.');
    }
    const user = await updateUserRole(
      userId,
      req.body as UpdateUserRoleInput,
      req.user!.user_id,
      req.clientIp,
    );
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

export async function updateUserStatusHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = Number(req.params.id);
    if (!Number.isInteger(userId) || userId <= 0) {
      throw badRequest('Invalid user ID.');
    }
    const user = await updateUserStatus(
      userId,
      req.body as UpdateUserStatusInput,
      req.user!.user_id,
      req.clientIp,
    );
    res.json({ user });
  } catch (err) {
    next(err);
  }
}
