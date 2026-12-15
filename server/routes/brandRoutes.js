import express from 'express';
import { getBrandConfig, setupBrandWorkflow } from '../controllers/brandController.js';
import { excelUpload } from '../controllers/inventoryController.js';
import { requireAuth, requireInventoryRead, requireInventoryWrite } from '../middleware/auth.js';

const router = express.Router();

router.use(requireAuth);

router.get('/config', requireInventoryRead, getBrandConfig);
router.post('/setup', requireInventoryWrite, excelUpload.single('file'), setupBrandWorkflow);

export default router;
