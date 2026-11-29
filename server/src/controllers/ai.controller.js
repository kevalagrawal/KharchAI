import * as aiService from '../services/ai.service.js';
import { generateTransactionTip } from '../services/ai/transactionTip.js';
import { sendSuccess } from '../utils/response.js';

export async function financialSummary(req, res) {
  sendSuccess(res, await aiService.generateFinancialSummary(req.supabase, req.user, req.validated.body), 'Summary generated');
}

export async function recommendations(req, res) {
  sendSuccess(res, await aiService.generateRecommendations(req.supabase, req.user, req.validated.body), 'Recommendations generated');
}

export async function chat(req, res) {
  sendSuccess(res, await aiService.chat(req.supabase, req.user, req.validated.body), 'Reply generated');
}

export async function transactionTip(req, res) {
  sendSuccess(res, await generateTransactionTip(req.supabase, req.user, req.validated.body), 'Tip generated');
}

export async function categorizeExpense(req, res) {
  sendSuccess(res, await aiService.categorizeExpense(req.supabase, req.validated.body), 'Category suggestion generated');
}
