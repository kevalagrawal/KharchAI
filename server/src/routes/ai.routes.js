import { Router } from 'express';
import * as controller from '../controllers/ai.controller.js';
import { aiLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  categorizeRequestSchema,
  chatRequestSchema,
  insightRequestSchema,
  transactionTipRequestSchema,
} from '../validators/ai.validator.js';

const router = Router();
router.use(aiLimiter);
router.post('/financial-summary', validate({ body: insightRequestSchema }), controller.financialSummary);
router.post('/recommendations', validate({ body: insightRequestSchema }), controller.recommendations);
router.post('/chat', validate({ body: chatRequestSchema }), controller.chat);
router.post('/categorize-expense', validate({ body: categorizeRequestSchema }), controller.categorizeExpense);
router.post('/transaction-tip', validate({ body: transactionTipRequestSchema }), controller.transactionTip);
export default router;
