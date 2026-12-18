import path from 'path';
import { ROLES } from '../../config/constants';
import { badRequest, forbidden, notFound } from '../../errors/httpErrors';
import { writeAuditLog } from '../../lib/audit';
import { prisma } from '../../lib/prisma';
import { AuthUser } from '../../types/express';

export const MAX_PROJECT_DOCUMENT_BYTES = 3 * 1024 * 1024; // 3 MB per file (Vercel-safe)

const EXTENSION_TO_MIME: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.csv': 'text/csv',
  '.txt': 'text/plain',
  '.md': 'text/markdown',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

const INLINE_PREVIEW_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export const projectDocumentSelect = {
  document_id: true,
  project_id: true,
  file_name: true,
  mime_type: true,
  file_size: true,
  description: true,
  is_active: true,
  uploaded_by: true,
  created_at: true,
  updated_at: true,
  uploadedByUser: {
    select: {
      user_id: true,
      username: true,
      employee: {
        select: {
          employee_id: true,
          employee_code: true,
          employee_name: true,
        },
      },
    },
  },
} as const;

async function loadProjectWithAccessCheck(projectId: number, user: AuthUser) {
  const project = await prisma.projectMaster.findUnique({
    where: { project_id: projectId },
    select: {
      project_id: true,
      project_manager_id: true,
      is_active: true,
    },
  });

  if (!project) {
    throw notFound('Project not found.');
  }

  if (user.role_name === ROLES.PROJECT_MANAGER && project.project_manager_id !== user.employee_id) {
    throw forbidden('You can only access documents for projects assigned to you.');
  }

  return project;
}

function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName || 'document').replace(/[\r\n"<>|:*?\\/]/g, '_').trim();
  if (!base) return 'document';
  return base.slice(0, 255);
}

function resolveValidatedMimeType(fileName: string, reportedMime: string): string {
  const ext = path.extname(fileName).toLowerCase();
  const canonicalMime = EXTENSION_TO_MIME[ext];
  if (!canonicalMime) {
    throw badRequest(
      'Unsupported file type. Allowed: PDF, Word (.doc/.docx), Excel (.xls/.xlsx), CSV, TXT, MD, PNG, JPG, WEBP.',
    );
  }

  const normalizedReported = (reportedMime || '').toLowerCase().split(';')[0].trim();
  if (
    normalizedReported &&
    normalizedReported !== 'application/octet-stream' &&
    normalizedReported !== canonicalMime &&
    !(ext === '.csv' && normalizedReported === 'application/vnd.ms-excel') &&
    !(ext === '.md' && normalizedReported === 'text/plain') &&
    !(ext === '.jpg' && normalizedReported === 'image/jpg')
  ) {
    // Allow minor browser MIME variations only for matching family, reject obvious spoofing (e.g. text/html)
    if (normalizedReported.includes('html') || normalizedReported.includes('javascript') || normalizedReported.includes('svg')) {
      throw badRequest('File MIME type is not permitted.');
    }
  }

  return canonicalMime;
}

export async function listProjectDocuments(
  projectId: number,
  user: AuthUser,
  isActiveFilter?: boolean,
) {
  await loadProjectWithAccessCheck(projectId, user);

  const items = await prisma.projectDocument.findMany({
    where: {
      project_id: projectId,
      is_active: isActiveFilter !== undefined ? isActiveFilter : true,
    },
    select: projectDocumentSelect,
    orderBy: { document_id: 'desc' },
  });

  return { items };
}

export async function uploadProjectDocument(
  projectId: number,
  file: Express.Multer.File | undefined,
  description: string | undefined,
  user: AuthUser,
  ipAddress?: string,
) {
  if (user.role_name !== ROLES.HR_MANAGER) {
    throw forbidden('Only HR Manager can upload project documents.');
  }

  const project = await loadProjectWithAccessCheck(projectId, user);
  if (!project.is_active) {
    throw badRequest('Cannot upload documents to an archived project.');
  }

  if (!file || !file.buffer || file.size <= 0) {
    throw badRequest('Please choose a non-empty document file to upload.');
  }

  if (file.size > MAX_PROJECT_DOCUMENT_BYTES) {
    throw badRequest('Document exceeds maximum allowed size of 3 MB.');
  }

  const safeName = sanitizeFileName(file.originalname);
  const safeMime = resolveValidatedMimeType(safeName, file.mimetype);
  const cleanDescription = description?.trim() ? description.trim().slice(0, 255) : null;

  return prisma.$transaction(async (tx) => {
    const created = await tx.projectDocument.create({
      data: {
        project_id: projectId,
        file_name: safeName,
        mime_type: safeMime,
        file_size: file.size,
        description: cleanDescription,
        file_data: new Uint8Array(file.buffer),
        is_active: true,
        uploaded_by: user.user_id,
        updated_by: user.user_id,
      },
      select: projectDocumentSelect,
    });

    await writeAuditLog(tx, {
      tableName: 'project_document',
      recordId: created.document_id,
      actionType: 'INSERT',
      oldValues: null,
      newValues: {
        document_id: created.document_id,
        project_id: created.project_id,
        file_name: created.file_name,
        mime_type: created.mime_type,
        file_size: created.file_size,
        description: created.description,
      },
      changedBy: user.user_id,
      ipAddress,
    });

    return created;
  });
}

export async function getProjectDocumentDownload(
  projectId: number,
  documentId: number,
  user: AuthUser,
) {
  await loadProjectWithAccessCheck(projectId, user);

  const doc = await prisma.projectDocument.findFirst({
    where: {
      document_id: documentId,
      project_id: projectId,
      is_active: true,
    },
    select: {
      document_id: true,
      file_name: true,
      mime_type: true,
      file_size: true,
      file_data: true,
    },
  });

  if (!doc) {
    throw notFound('Project document not found.');
  }

  return {
    document_id: doc.document_id,
    file_name: doc.file_name,
    mime_type: doc.mime_type,
    file_size: doc.file_size,
    file_data: Buffer.from(doc.file_data),
    canInline: INLINE_PREVIEW_MIMES.has(doc.mime_type),
  };
}

export async function toggleProjectDocumentActive(
  projectId: number,
  documentId: number,
  isActive: boolean,
  user: AuthUser,
  ipAddress?: string,
) {
  if (user.role_name !== ROLES.HR_MANAGER && user.role_name !== ROLES.SUPER_ADMIN) {
    throw forbidden('Only HR Manager or Super Admin can modify project documents.');
  }

  await loadProjectWithAccessCheck(projectId, user);

  const existing = await prisma.projectDocument.findFirst({
    where: {
      document_id: documentId,
      project_id: projectId,
    },
    select: {
      document_id: true,
      file_name: true,
      is_active: true,
    },
  });

  if (!existing) {
    throw notFound('Project document not found.');
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.projectDocument.update({
      where: { document_id: documentId },
      data: {
        is_active: isActive,
        updated_by: user.user_id,
      },
      select: projectDocumentSelect,
    });

    await writeAuditLog(tx, {
      tableName: 'project_document',
      recordId: documentId,
      actionType: isActive ? 'UPDATE' : 'SOFT_DELETE',
      oldValues: { is_active: existing.is_active, file_name: existing.file_name },
      newValues: { is_active: updated.is_active, file_name: updated.file_name },
      changedBy: user.user_id,
      ipAddress,
    });

    return updated;
  });
}
