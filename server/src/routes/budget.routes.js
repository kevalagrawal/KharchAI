import { Router } from 'express';
import * as controller from '../controllers/budget.controller.js';
import { validate } from '../middleware/validate.js';
import { budgetPeriodQuery, createBudgetSchema, updateBudgetSchema } from '../validators/budget.validator.js';
import { idParams } from '../validators/common.js';

const router = Router();
router.get('/', validate({ query: budgetPeriodQuery }), controller.list);
router.get('/summary', validate({ query: budgetPeriodQuery }), controller.summary);
router.post('/', validate({ body: createBudgetSchema }), controller.create);
router.put('/:id', validate({ params: idParams, body: updateBudgetSchema }), controller.update);
router.delete('/:id', validate({ params: idParams }), controller.remove);
export default router;
