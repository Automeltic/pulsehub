import { Router } from 'express';
import { listTraces, getTrace, createSpan } from '../controllers/traces.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();

router.use(authMiddleware);

router.get('/', listTraces);
router.get('/:traceId', getTrace);
router.post('/', createSpan);

export default router;
