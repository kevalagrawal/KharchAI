import { Router } from 'express';
import * as controller from '../controllers/analytics.controller.js';
import { validate } from '../middleware/validate.js';
import { categoriesQuery, rangeQuery, trendsQuery } from '../validators/analytics.validator.js';

const router = Router();
router.get('/monthly', validate({ query: rangeQuery }), controller.monthly);
router.get('/categories', validate({ query: categoriesQuery }), controller.categories);
router.get('/trends', validate({ query: trendsQuery }), controller.trends);
router.get('/comparison', validate({ query: rangeQuery }), controller.comparison);
export default router;
