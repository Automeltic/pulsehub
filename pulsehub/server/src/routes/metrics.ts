import { Router } from 'express';
import { listMetrics, getMetric, getMetricData, createMetric, deleteMetric } from '../controllers/metrics.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();

router.use(authMiddleware);

router.get('/', listMetrics);
router.get('/:id', getMetric);
router.get('/:id/data', getMetricData);
router.post('/', createMetric);
router.delete('/:id', deleteMetric);

export default router;
