import { Router } from 'express';
import allocationsRoutes from './allocations.routes';
import auditRoutes from './audit.routes';
import authRoutes from './auth.routes';
import dashboardRoutes from './dashboard.routes';
import employeesRoutes from './employees.routes';
import mastersRoutes from './masters.routes';
import projectsRoutes from './projects.routes';
import requisitionsRoutes from './requisitions.routes';
import usersRoutes from './users.routes';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

router.use('/auth', authRoutes);
router.use('/users', usersRoutes);
router.use('/masters', mastersRoutes);
router.use('/employees', employeesRoutes);
router.use('/projects', projectsRoutes);
router.use('/requisitions', requisitionsRoutes);
router.use('/allocations', allocationsRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/audit-logs', auditRoutes);

export default router;
