import { Router } from 'express';
import { ROLES } from '../config/constants';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';
import { validateBody, validateQuery } from '../middleware/validate';
import {
  createProjectInchargeUserHandler,
  createUserHandler,
  listUnlinkedEmployeesHandler,
  listUsersHandler,
  updateUserRoleHandler,
  updateUserStatusHandler,
} from '../modules/users/users.controller';
import {
  createProjectInchargeUserSchema,
  createUserSchema,
  listUsersQuerySchema,
  updateUserRoleSchema,
  updateUserStatusSchema,
} from '../modules/users/users.schema';

const router = Router();

router.use(authenticate);

// HR Manager & Super Admin can create ONLY Project Incharge logins (with must_change_password = true)
router.post(
  '/project-incharge',
  authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER),
  validateBody(createProjectInchargeUserSchema),
  createProjectInchargeUserHandler,
);

// All other user administration remains strictly Super Admin only
router.use(authorize(ROLES.SUPER_ADMIN));

router.get('/', validateQuery(listUsersQuerySchema), listUsersHandler);
router.get('/unlinked-employees', listUnlinkedEmployeesHandler);
router.post('/', validateBody(createUserSchema), createUserHandler);
router.patch('/:id/role', validateBody(updateUserRoleSchema), updateUserRoleHandler);
router.patch('/:id/status', validateBody(updateUserStatusSchema), updateUserStatusHandler);

export default router;
