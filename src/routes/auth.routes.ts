import { Router } from 'express';
import { authenticate } from '../middleware/authenticate';
import { authRateLimiter } from '../middleware/rateLimit';
import { validateBody } from '../middleware/validate';
import { loginHandler, logoutHandler, meHandler } from '../modules/auth/auth.controller';
import { loginSchema } from '../modules/auth/auth.schema';

const router = Router();

router.post('/login', authRateLimiter, validateBody(loginSchema), loginHandler);
router.post('/logout', logoutHandler);
router.get('/me', authenticate, meHandler);

export default router;
