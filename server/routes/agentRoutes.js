import express from 'express';
import {
  agentLogin,
  getAgentManifest,
  getAgentCatalog,
  getAgentInventory,
  getAgentSales,
  agentUpdateInventory,
  agentCreateProduct
} from '../controllers/agentController.js';
import { requireAgentAuth, requireAgentOperator } from '../middleware/auth.js';

const router = express.Router();

router.post('/login', agentLogin);
router.get('/manifest', getAgentManifest);

router.get('/catalog', requireAgentAuth, getAgentCatalog);
router.get('/inventory', requireAgentAuth, getAgentInventory);
router.get('/sales', requireAgentAuth, getAgentSales);

router.post('/inventory/update', requireAgentAuth, requireAgentOperator, agentUpdateInventory);
router.post('/products', requireAgentAuth, requireAgentOperator, agentCreateProduct);

export default router;
