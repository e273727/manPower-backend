import { Router } from 'express';
import { ROLES } from '../config/constants';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';
import { validateBody, validateQuery } from '../middleware/validate';
import {
  createUserHandler,
  listUnlinkedEmployeesHandler,
  listUsersHandler,
  updateUserRoleHandler,
  updateUserStatusHandler,
} from '../modules/users/users.controller';
import {
  createUserSchema,
  listUsersQuerySchema,
  updateUserRoleSchema,
  updateUserStatusSchema,
} from '../modules/users/users.schema';

const router = Router();

router.use(authenticate, authorize(ROLES.SUPER_ADMIN));

router.get('/', validateQuery(listUsersQuerySchema), listUsersHandler);
router.get('/unlinked-employees', listUnlinkedEmployeesHandler);
router.post('/', validateBody(createUserSchema), createUserHandler);
router.patch('/:id/role', validateBody(updateUserRoleSchema), updateUserRoleHandler);
router.patch('/:id/status', validateBody(updateUserStatusSchema), updateUserStatusHandler);

export default router;
