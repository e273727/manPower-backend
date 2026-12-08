import { Router } from 'express';
import { ROLES } from '../config/constants';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';
import { validateBody, validateQuery } from '../middleware/validate';
import {
  createAllocationHandler,
  getAllocationHandler,
  listAllocationsHandler,
  listEligibleEmployeesHandler,
  releaseAllocationHandler,
  toggleAllocationActiveHandler,
  updateAllocationHandler,
} from '../modules/allocations/allocations.controller';
import {
  createAllocationSchema,
  eligibleEmployeesQuerySchema,
  listAllocationsQuerySchema,
  releaseAllocationSchema,
  toggleAllocationActiveSchema,
  updateAllocationSchema,
} from '../modules/allocations/allocations.schema';

const router = Router();

router.use(authenticate);

router.get(
  '/eligible-employees',
  authorize(ROLES.HR_MANAGER),
  validateQuery(eligibleEmployeesQuerySchema),
  listEligibleEmployeesHandler,
);
router.get(
  '/',
  authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER, ROLES.PROJECT_MANAGER),
  validateQuery(listAllocationsQuerySchema),
  listAllocationsHandler,
);
router.get(
  '/:id',
  authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER, ROLES.PROJECT_MANAGER),
  getAllocationHandler,
);
router.post(
  '/',
  authorize(ROLES.HR_MANAGER),
  validateBody(createAllocationSchema),
  createAllocationHandler,
);
router.patch(
  '/:id',
  authorize(ROLES.HR_MANAGER),
  validateBody(updateAllocationSchema),
  updateAllocationHandler,
);
router.post(
  '/:id/release',
  authorize(ROLES.HR_MANAGER),
  validateBody(releaseAllocationSchema),
  releaseAllocationHandler,
);
router.patch(
  '/:id/status',
  authorize(ROLES.HR_MANAGER),
  validateBody(toggleAllocationActiveSchema),
  toggleAllocationActiveHandler,
);

export default router;
