import { NextFunction, Request, Response } from 'express';
import { badRequest } from '../../errors/httpErrors';
import {
  getProjectDocumentDownload,
  listProjectDocuments,
  toggleProjectDocumentActive,
  uploadProjectDocument,
} from './projects.documents';
import {
  CreateProjectInput,
  ListProjectDocumentsQuery,
  ListProjectsQuery,
  UpdateProjectInput,
} from './projects.schema';
import {
  assignProjectManager,
  createProject,
  getProjectById,
  listProjects,
  toggleProjectActive,
  updateProject,
} from './projects.service';

function parseId(raw: string | string[] | undefined, label = 'ID'): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) {
    throw badRequest(`Invalid ${label}.`);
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
    const project = await getProjectById(parseId(req.params.id, 'project ID'), req.user!);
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
      parseId(req.params.id, 'project ID'),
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
      parseId(req.params.id, 'project ID'),
      is_active,
      req.user!,
      req.clientIp,
    );
    res.json({ project });
  } catch (err) {
    next(err);
  }
}

export async function assignProjectManagerHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { project_manager_id } = req.body as { project_manager_id: number };
    const project = await assignProjectManager(
      parseId(req.params.id, 'project ID'),
      project_manager_id,
      req.user!,
      req.clientIp,
    );
    res.json({ project });
  } catch (err) {
    next(err);
  }
}

export async function listProjectDocumentsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as unknown as ListProjectDocumentsQuery;
    const result = await listProjectDocuments(
      parseId(req.params.id, 'project ID'),
      req.user!,
      query.is_active,
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function uploadProjectDocumentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const description =
      typeof req.body?.description === 'string' ? req.body.description : undefined;
    const document = await uploadProjectDocument(
      parseId(req.params.id, 'project ID'),
      req.file,
      description,
      req.user!,
      req.clientIp,
    );
    res.status(201).json({ document });
  } catch (err) {
    next(err);
  }
}

export async function downloadProjectDocumentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const doc = await getProjectDocumentDownload(
      parseId(req.params.id, 'project ID'),
      parseId(req.params.docId, 'document ID'),
      req.user!,
    );
    const wantsInline = req.query.inline === 'true' && doc.canInline;
    const dispositionType = wantsInline ? 'inline' : 'attachment';
    const encodedName = encodeURIComponent(doc.file_name);

    res.setHeader('Content-Type', doc.mime_type);
    res.setHeader('Content-Length', String(doc.file_size));
    res.setHeader(
      'Content-Disposition',
      `${dispositionType}; filename="${doc.file_name}"; filename*=UTF-8''${encodedName}`,
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(doc.file_data);
  } catch (err) {
    next(err);
  }
}

export async function toggleProjectDocumentActiveHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { is_active } = req.body as { is_active: boolean };
    const document = await toggleProjectDocumentActive(
      parseId(req.params.id, 'project ID'),
      parseId(req.params.docId, 'document ID'),
      is_active,
      req.user!,
      req.clientIp,
    );
    res.json({ document });
  } catch (err) {
    next(err);
  }
}
