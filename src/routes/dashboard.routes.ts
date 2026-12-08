import { Router } from 'express';
import { authenticate } from '../middleware/authenticate';
import { getDashboardCountsHandler } from '../modules/dashboard/dashboard.controller';

const router = Router();

router.use(authenticate);
router.get('/counts', getDashboardCountsHandler);

export default router;
