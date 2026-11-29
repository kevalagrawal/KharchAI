import { Router } from 'express';
import * as controller from '../controllers/transaction.controller.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/common.js';
import {
  createTransactionSchema,
  listTransactionsQuery,
  updateTransactionSchema,
} from '../validators/transaction.validator.js';

const router = Router();
router.get('/', validate({ query: listTransactionsQuery }), controller.list);
router.get('/:id', validate({ params: idParams }), controller.getById);
router.post('/', validate({ body: createTransactionSchema }), controller.create);
router.put('/:id', validate({ params: idParams, body: updateTransactionSchema }), controller.update);
router.delete('/:id', validate({ params: idParams }), controller.remove);
export default router;
