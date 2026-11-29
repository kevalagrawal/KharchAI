import * as categoryService from '../services/category.service.js';
import { sendSuccess } from '../utils/response.js';

export async function list(req, res) {
  const categories = await categoryService.listCategories(req.supabase, req.validated.query);
  sendSuccess(res, categories, 'Categories loaded');
}

export async function create(req, res) {
  const category = await categoryService.createCategory(req.supabase, req.user.id, req.validated.body);
  sendSuccess(res, category, 'Category created successfully', 201);
}

export async function update(req, res) {
  const category = await categoryService.updateCategory(req.supabase, req.user.id, req.validated.params.id, req.validated.body);
  sendSuccess(res, category, 'Category updated successfully');
}

export async function remove(req, res) {
  const result = await categoryService.deleteCategory(req.supabase, req.user.id, req.validated.params.id, req.validated.query);
  const message = result.reassignedTransactions
    ? `Category deleted. ${result.reassignedTransactions} transaction(s) were moved.`
    : 'Category deleted successfully';
  sendSuccess(res, result, message);
}
