import { Router } from 'express';
import { ROLES } from '../config/constants';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';
import { validateBody, validateQuery } from '../middleware/validate';
import {
  createProjectHandler,
  getProjectHandler,
  listProjectsHandler,
  toggleProjectActiveHandler,
  updateProjectHandler,
} from '../modules/projects/projects.controller';
import {
  createProjectSchema,
  listProjectsQuerySchema,
  toggleProjectActiveSchema,
  updateProjectSchema,
} from '../modules/projects/projects.schema';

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
  authorize(ROLES.HR_MANAGER, ROLES.PROJECT_MANAGER),
  validateBody(createProjectSchema),
  createProjectHandler,
);
router.put(
  '/:id',
  authorize(ROLES.HR_MANAGER, ROLES.PROJECT_MANAGER),
  validateBody(updateProjectSchema),
  updateProjectHandler,
);
router.patch(
  '/:id/status',
  authorize(ROLES.SUPER_ADMIN),
  validateBody(toggleProjectActiveSchema),
  toggleProjectActiveHandler,
);

export default router;
