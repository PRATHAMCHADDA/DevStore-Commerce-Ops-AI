import express from 'express';
import { executePromptCommand } from '../controllers/promptController.js';
import { requireHumanOrAgentAuth } from '../middleware/auth.js';

const router = express.Router();

router.post('/execute', requireHumanOrAgentAuth, executePromptCommand);

export default router;
