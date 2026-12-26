import { Router } from 'express';
import { ROLES } from '../config/constants';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';
import { validateBody, validateQuery } from '../middleware/validate';
import {
  createAttendanceSubmissionHandler,
  deleteDraftAttendanceSubmissionHandler,
  exportAttendanceSubmissionHandler,
  exportConsolidatedAttendanceHandler,
  getAttendanceSubmissionHandler,
  listAttendanceSubmissionsHandler,
  submitAttendanceSubmissionHandler,
  syncDraftAttendanceEntriesHandler,
  updateAttendanceEntriesHandler,
  verifyAttendanceSubmissionHandler,
} from '../modules/attendance/attendance.controller';
import {
  consolidatedExportQuerySchema,
  createAttendanceSubmissionSchema,
  exportAttendanceQuerySchema,
  listAttendanceSubmissionsQuerySchema,
  updateAttendanceEntriesSchema,
} from '../modules/attendance/attendance.schema';

const router = Router();

router.use(authenticate);

router.get(
  '/export',
  authorize(ROLES.HR_MANAGER),
  validateQuery(consolidatedExportQuerySchema),
  exportConsolidatedAttendanceHandler,
);

router.get(
  '/submissions',
  authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER, ROLES.PROJECT_MANAGER),
  validateQuery(listAttendanceSubmissionsQuerySchema),
  listAttendanceSubmissionsHandler,
);
router.post(
  '/submissions',
  authorize(ROLES.PROJECT_MANAGER),
  validateBody(createAttendanceSubmissionSchema),
  createAttendanceSubmissionHandler,
);
router.get(
  '/submissions/:id',
  authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER, ROLES.PROJECT_MANAGER),
  getAttendanceSubmissionHandler,
);
router.delete(
  '/submissions/:id',
  authorize(ROLES.PROJECT_MANAGER),
  deleteDraftAttendanceSubmissionHandler,
);
router.post(
  '/submissions/:id/sync',
  authorize(ROLES.PROJECT_MANAGER),
  syncDraftAttendanceEntriesHandler,
);
router.put(
  '/submissions/:id/entries',
  authorize(ROLES.HR_MANAGER, ROLES.PROJECT_MANAGER),
  validateBody(updateAttendanceEntriesSchema),
  updateAttendanceEntriesHandler,
);
router.post(
  '/submissions/:id/submit',
  authorize(ROLES.PROJECT_MANAGER),
  submitAttendanceSubmissionHandler,
);
router.post(
  '/submissions/:id/verify',
  authorize(ROLES.HR_MANAGER),
  verifyAttendanceSubmissionHandler,
);
router.get(
  '/submissions/:id/export',
  authorize(ROLES.HR_MANAGER),
  validateQuery(exportAttendanceQuerySchema),
  exportAttendanceSubmissionHandler,
);

export default router;
