import { Router } from 'express';
import { listServices, getService, createService, deleteService } from '../controllers/services.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();

router.use(authMiddleware);

router.get('/', listServices);
router.get('/:id', getService);
router.post('/', createService);
router.delete('/:id', deleteService);

export default router;
