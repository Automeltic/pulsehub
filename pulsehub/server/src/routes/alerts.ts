import { Router } from 'express';
import { listAlertRules, getAlertRule, createAlertRule, updateAlertRule, deleteAlertRule, listAlertEvents } from '../controllers/alerts.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();

router.use(authMiddleware);

router.get('/rules', listAlertRules);
router.get('/rules/:id', getAlertRule);
router.post('/rules', createAlertRule);
router.put('/rules/:id', updateAlertRule);
router.delete('/rules/:id', deleteAlertRule);
router.get('/events', listAlertEvents);

export default router;
