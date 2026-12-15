import { executeInventoryPrompt } from '../services/promptEngine.js';

export const executePromptCommand = async (req, res, next) => {
  try {
    const { prompt } = req.body;
    const actor = req.agent || req.user;
    const result = await executeInventoryPrompt(prompt, actor);
    res.status(200).json({
      success: true,
      executedBy: {
        role: actor?.role,
        identity: actor?.email || actor?.agentId || actor?.name
      },
      ...result
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({
        success: false,
        message: error.message
      });
    }
    next(error);
  }
};
