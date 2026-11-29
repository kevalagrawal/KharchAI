import * as budgetService from '../services/budget.service.js';
import { sendSuccess } from '../utils/response.js';

export async function list(req, res) {
  const budgets = await budgetService.listBudgets(req.supabase, req.user.id, req.validated.query);
  sendSuccess(res, budgets, 'Budgets loaded');
}

export async function summary(req, res) {
  const data = await budgetService.getBudgetSummary(req.supabase, req.validated.query);
  sendSuccess(res, data, 'Budget summary loaded');
}

export async function create(req, res) {
  const budget = await budgetService.createBudget(req.supabase, req.user.id, req.validated.body);
  sendSuccess(res, budget, 'Budget created successfully', 201);
}

export async function update(req, res) {
  const budget = await budgetService.updateBudget(req.supabase, req.user.id, req.validated.params.id, req.validated.body);
  sendSuccess(res, budget, 'Budget updated successfully');
}

export async function remove(req, res) {
  const result = await budgetService.deleteBudget(req.supabase, req.user.id, req.validated.params.id);
  sendSuccess(res, result, 'Budget deleted successfully');
}
