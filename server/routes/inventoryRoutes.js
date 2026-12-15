import express from 'express';
import {
  excelUpload,
  uploadInventoryExcel,
  downloadInventoryExcel
} from '../controllers/inventoryController.js';
import {
  requireAuth,
  requireInventoryRead,
  requireInventoryWrite
} from '../middleware/auth.js';

const router = express.Router();

router.use(requireAuth);

router.post('/upload-excel', requireInventoryWrite, excelUpload.single('file'), uploadInventoryExcel);
router.get('/download-excel', requireInventoryRead, downloadInventoryExcel);

export default router;
