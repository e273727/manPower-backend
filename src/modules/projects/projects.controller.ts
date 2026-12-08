import { NextFunction, Request, Response } from 'express';
import { badRequest } from '../../errors/httpErrors';
import { CreateProjectInput, ListProjectsQuery, UpdateProjectInput } from './projects.schema';
import {
  createProject,
  getProjectById,
  listProjects,
  toggleProjectActive,
  updateProject,
} from './projects.service';

function parseId(raw: string | string[] | undefined): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) {
    throw badRequest( 'Invalid project ID.');
  }
  return n;
}

export async function listProjectsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await listProjects(req.query as unknown as ListProjectsQuery, req.user!);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getProjectHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const project = await getProjectById(parseId(req.params.id), req.user!);
    res.json({ project });
  } catch (err) {
    next(err);
  }
}

export async function createProjectHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const project = await createProject(req.body as CreateProjectInput, req.user!, req.clientIp);
    res.status(201).json({ project });
  } catch (err) {
    next(err);
  }
}

export async function updateProjectHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const project = await updateProject(
      parseId(req.params.id),
      req.body as UpdateProjectInput,
      req.user!,
      req.clientIp,
    );
    res.json({ project });
  } catch (err) {
    next(err);
  }
}

export async function toggleProjectActiveHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { is_active } = req.body as { is_active: boolean };
    const project = await toggleProjectActive(
      parseId(req.params.id),
      is_active,
      req.user!,
      req.clientIp,
    );
    res.json({ project });
  } catch (err) {
    next(err);
  }
}
