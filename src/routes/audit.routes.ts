import { Router } from 'express';
import { ROLES } from '../config/constants';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';
import { validateQuery } from '../middleware/validate';
import { listAuditLogsHandler } from '../modules/audit/audit.controller';
import { listAuditLogsQuerySchema } from '../modules/audit/audit.schema';

const router = Router();

router.use(authenticate, authorize(ROLES.SUPER_ADMIN));
router.get('/', validateQuery(listAuditLogsQuerySchema), listAuditLogsHandler);

export default router;
