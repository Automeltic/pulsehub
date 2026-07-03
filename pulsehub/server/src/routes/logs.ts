import { Router } from 'express';
import { searchLogs, createLog } from '../controllers/logs.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();

router.use(authMiddleware);

router.get('/', searchLogs);
router.post('/', createLog);

export default router;
