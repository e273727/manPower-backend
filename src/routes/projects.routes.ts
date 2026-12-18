import { Router } from 'express';
import multer from 'multer';
import { ROLES } from '../config/constants';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';
import { validateBody, validateQuery } from '../middleware/validate';
import {
  assignProjectManagerHandler,
  createProjectHandler,
  downloadProjectDocumentHandler,
  getProjectHandler,
  listProjectDocumentsHandler,
  listProjectsHandler,
  toggleProjectActiveHandler,
  toggleProjectDocumentActiveHandler,
  updateProjectHandler,
  uploadProjectDocumentHandler,
} from '../modules/projects/projects.controller';
import { MAX_PROJECT_DOCUMENT_BYTES } from '../modules/projects/projects.documents';
import {
  assignProjectManagerSchema,
  createProjectSchema,
  listProjectDocumentsQuerySchema,
  listProjectsQuerySchema,
  toggleProjectActiveSchema,
  toggleProjectDocumentActiveSchema,
  updateProjectSchema,
} from '../modules/projects/projects.schema';

const uploadDocument = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PROJECT_DOCUMENT_BYTES },
});

const router = Router();

router.use(authenticate);

router.get(
  '/',
  authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER, ROLES.PROJECT_MANAGER),
  validateQuery(listProjectsQuerySchema),
  listProjectsHandler,
);
router.get(
  '/:id',
  authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER, ROLES.PROJECT_MANAGER),
  getProjectHandler,
);
router.post(
  '/',
  authorize(ROLES.HR_MANAGER),
  validateBody(createProjectSchema),
  createProjectHandler,
);
router.put(
  '/:id',
  authorize(ROLES.HR_MANAGER),
  validateBody(updateProjectSchema),
  updateProjectHandler,
);
router.patch(
  '/:id/manager',
  authorize(ROLES.HR_MANAGER),
  validateBody(assignProjectManagerSchema),
  assignProjectManagerHandler,
);
router.patch(
  '/:id/status',
  authorize(ROLES.SUPER_ADMIN),
  validateBody(toggleProjectActiveSchema),
  toggleProjectActiveHandler,
);

router.get(
  '/:id/documents',
  authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER, ROLES.PROJECT_MANAGER),
  validateQuery(listProjectDocumentsQuerySchema),
  listProjectDocumentsHandler,
);
router.post(
  '/:id/documents',
  authorize(ROLES.HR_MANAGER),
  uploadDocument.single('file'),
  uploadProjectDocumentHandler,
);
router.get(
  '/:id/documents/:docId/download',
  authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER, ROLES.PROJECT_MANAGER),
  downloadProjectDocumentHandler,
);
router.patch(
  '/:id/documents/:docId/status',
  authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER),
  validateBody(toggleProjectDocumentActiveSchema),
  toggleProjectDocumentActiveHandler,
);

export default router;
