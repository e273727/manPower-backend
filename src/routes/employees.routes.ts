import { Router } from 'express';
import { ROLES } from '../config/constants';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';
import { validateBody, validateQuery } from '../middleware/validate';
import {
  createEmployeeHandler,
  exitEmployeeHandler,
  extendContractHandler,
  getEmployeeHandler,
  listEmployeeOptionsHandler,
  listEmployeesHandler,
  toggleEmployeeActiveHandler,
  toggleEmployeeSkillStatusHandler,
  updateEmployeeHandler,
  upsertEmployeeSkillHandler,
} from '../modules/employees/employees.controller';
import {
  createEmployeeSchema,
  exitOrDeactivateEmployeeSchema,
  extendContractSchema,
  listEmployeeOptionsQuerySchema,
  listEmployeesQuerySchema,
  toggleEmployeeActiveSchema,
  toggleEmployeeSkillSchema,
  updateEmployeeSchema,
  upsertEmployeeSkillSchema,
} from '../modules/employees/employees.schema';

const router = Router();

router.use(authenticate);

router.get(
  '/options',
  authorize(ROLES.HR_MANAGER, ROLES.PROJECT_MANAGER),
  validateQuery(listEmployeeOptionsQuerySchema),
  listEmployeeOptionsHandler,
);
router.get('/', authorize(ROLES.HR_MANAGER), validateQuery(listEmployeesQuerySchema), listEmployeesHandler);
router.get(
  '/:id',
  authorize(ROLES.HR_MANAGER, ROLES.SUPER_ADMIN, ROLES.PROJECT_MANAGER),
  getEmployeeHandler,
);
router.post('/', authorize(ROLES.HR_MANAGER), validateBody(createEmployeeSchema), createEmployeeHandler);
router.put('/:id', authorize(ROLES.HR_MANAGER), validateBody(updateEmployeeSchema), updateEmployeeHandler);
router.patch(
  '/:id/status',
  authorize(ROLES.HR_MANAGER),
  validateBody(toggleEmployeeActiveSchema),
  toggleEmployeeActiveHandler,
);
router.patch(
  '/:id/exit',
  authorize(ROLES.HR_MANAGER),
  validateBody(exitOrDeactivateEmployeeSchema),
  exitEmployeeHandler,
);
router.post(
  '/:id/skills',
  authorize(ROLES.HR_MANAGER),
  validateBody(upsertEmployeeSkillSchema),
  upsertEmployeeSkillHandler,
);
router.patch(
  '/:id/skills/:skillId/status',
  authorize(ROLES.HR_MANAGER),
  validateBody(toggleEmployeeSkillSchema),
  toggleEmployeeSkillStatusHandler,
);
router.post(
  '/:id/contract-extensions',
  authorize(ROLES.HR_MANAGER),
  validateBody(extendContractSchema),
  extendContractHandler,
);

export default router;
