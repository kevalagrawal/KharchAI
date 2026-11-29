import { Router } from 'express';
import * as controller from '../controllers/dashboard.controller.js';
import { validate } from '../middleware/validate.js';
import { rangeQuery, recentTransactionsQuery } from '../validators/analytics.validator.js';

const router = Router();
router.get('/summary', validate({ query: rangeQuery }), controller.summary);
router.get('/charts', validate({ query: rangeQuery }), controller.charts);
router.get('/recent-transactions', validate({ query: recentTransactionsQuery }), controller.recentTransactions);
router.get('/category-breakdown', validate({ query: rangeQuery }), controller.categoryBreakdown);
export default router;
