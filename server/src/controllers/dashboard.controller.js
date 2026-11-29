import * as analyticsService from '../services/analytics.service.js';
import { getRecentTransactions } from '../services/transaction.service.js';
import { sendSuccess } from '../utils/response.js';

export async function summary(req, res) {
  sendSuccess(res, await analyticsService.getSummary(req.supabase, req.validated.query), 'Dashboard summary loaded');
}

export async function charts(req, res) {
  sendSuccess(res, await analyticsService.getDashboardCharts(req.supabase, req.validated.query), 'Dashboard charts loaded');
}

export async function recentTransactions(req, res) {
  const items = await getRecentTransactions(req.supabase, req.user.id, req.validated.query.limit);
  sendSuccess(res, items, 'Recent transactions loaded');
}

export async function categoryBreakdown(req, res) {
  const data = await analyticsService.getCategoryBreakdown(req.supabase, { ...req.validated.query, type: 'expense' });
  sendSuccess(res, data, 'Category breakdown loaded');
}
