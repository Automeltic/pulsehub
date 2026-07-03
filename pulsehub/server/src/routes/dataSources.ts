import { Router } from 'express';
import { listDataSources, getDataSource, createDataSource, updateDataSource, deleteDataSource } from '../controllers/dataSources.js';
import { authMiddleware, adminMiddleware } from '../middleware/auth.js';

const router = Router();

router.use(authMiddleware);

router.get('/', listDataSources);
router.get('/:id', getDataSource);
router.post('/', adminMiddleware, createDataSource);
router.put('/:id', adminMiddleware, updateDataSource);
router.delete('/:id', adminMiddleware, deleteDataSource);

export default router;
