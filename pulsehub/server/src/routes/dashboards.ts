import { Router } from 'express';
import { listDashboards, getDashboard, createDashboard, updateDashboard, deleteDashboard, listPanels, createPanel, updatePanel, deletePanel } from '../controllers/dashboards.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();

router.use(authMiddleware);

router.get('/', listDashboards);
router.get('/:id', getDashboard);
router.post('/', createDashboard);
router.put('/:id', updateDashboard);
router.delete('/:id', deleteDashboard);
router.get('/:dashboardId/panels', listPanels);
router.post('/:dashboardId/panels', createPanel);
router.put('/panels/:id', updatePanel);
router.delete('/panels/:id', deletePanel);

export default router;
