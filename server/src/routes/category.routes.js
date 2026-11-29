import { Router } from 'express';
import * as controller from '../controllers/category.controller.js';
import { validate } from '../middleware/validate.js';
import {
  createCategorySchema,
  deleteCategoryQuery,
  listCategoriesQuery,
  updateCategorySchema,
} from '../validators/category.validator.js';
import { idParams } from '../validators/common.js';

const router = Router();
router.get('/', validate({ query: listCategoriesQuery }), controller.list);
router.post('/', validate({ body: createCategorySchema }), controller.create);
router.put('/:id', validate({ params: idParams, body: updateCategorySchema }), controller.update);
router.delete('/:id', validate({ params: idParams, query: deleteCategoryQuery }), controller.remove);
export default router;
