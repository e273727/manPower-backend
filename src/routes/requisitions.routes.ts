import { Router } from 'express';
import { ROLES } from '../config/constants';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';
import { validateBody, validateQuery } from '../middleware/validate';
import {
  cancelRequisitionHandler,
  createRequisitionHandler,
  decideRequisitionHandler,
  getRequisitionApprovalsHandler,
  getRequisitionHandler,
  listRequisitionsHandler,
  toggleRequisitionActiveHandler,
  updateRequisitionHandler,
} from '../modules/requisitions/requisitions.controller';
import {
  createRequisitionSchema,
  decideRequisitionSchema,
  listRequisitionsQuerySchema,
  toggleRequisitionActiveSchema,
  updateRequisitionSchema,
} from '../modules/requisitions/requisitions.schema';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER, ROLES.PROJECT_MANAGER),
  validateQuery(listRequisitionsQuerySchema),
  listRequisitionsHandler,
);
router.post(
  '/',
  authorize(ROLES.HR_MANAGER, ROLES.PROJECT_MANAGER),
  validateBody(createRequisitionSchema),
  createRequisitionHandler,
);
router.get(
  '/:id',
  authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER, ROLES.PROJECT_MANAGER),
  getRequisitionHandler,
);
router.patch(
  '/:id',
  authorize(ROLES.HR_MANAGER, ROLES.PROJECT_MANAGER),
  validateBody(updateRequisitionSchema),
  updateRequisitionHandler,
);
router.post(
  '/:id/cancel',
  authorize(ROLES.HR_MANAGER, ROLES.PROJECT_MANAGER),
  cancelRequisitionHandler,
);
router.post(
  '/:id/decision',
  authorize(ROLES.HR_MANAGER, ROLES.SUPER_ADMIN),
  validateBody(decideRequisitionSchema),
  decideRequisitionHandler,
);
router.get(
  '/:id/approvals',
  authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER, ROLES.PROJECT_MANAGER),
  getRequisitionApprovalsHandler,
);
router.patch(
  '/:id/status',
  authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER),
  validateBody(toggleRequisitionActiveSchema),
  toggleRequisitionActiveHandler,
);

export default router;
