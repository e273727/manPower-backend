import { Router } from 'express';
import { ROLES } from '../config/constants';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';
import { validateQuery } from '../middleware/validate';
import {
  createMasterHandler,
  listMastersHandler,
  lookupPincodeHandler,
  toggleMasterStatusHandler,
  updateMasterHandler,
} from '../modules/masters/masters.controller';
import { listMastersQuerySchema } from '../modules/masters/masters.schema';

const router = Router();

router.use(authenticate);

router.get('/pincode/:code', lookupPincodeHandler);
router.get('/:type', validateQuery(listMastersQuerySchema), listMastersHandler);
router.post('/:type', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER), createMasterHandler);
router.put('/:type/:id', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER), updateMasterHandler);
router.patch('/:type/:id/status', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER), toggleMasterStatusHandler);

export default router;
