import * as analyticsService from '../services/analytics.service.js';
import { sendSuccess } from '../utils/response.js';

export async function monthly(req, res) {
  sendSuccess(res, await analyticsService.getMonthly(req.supabase, req.validated.query), 'Monthly analytics loaded');
}

export async function categories(req, res) {
  sendSuccess(res, await analyticsService.getCategoryBreakdown(req.supabase, req.validated.query), 'Category analytics loaded');
}

export async function trends(req, res) {
  sendSuccess(res, await analyticsService.getTrends(req.supabase, req.user.id, req.validated.query), 'Trend analytics loaded');
}

export async function comparison(req, res) {
  sendSuccess(res, await analyticsService.getComparison(req.supabase, req.validated.query), 'Comparison loaded');
}
