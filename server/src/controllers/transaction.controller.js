import * as transactionService from '../services/transaction.service.js';
import { sendSuccess } from '../utils/response.js';

export async function list(req, res) {
  const { items, pagination } = await transactionService.listTransactions(req.supabase, req.user.id, req.validated.query);
  sendSuccess(res, items, 'Transactions loaded', 200, { pagination });
}

export async function getById(req, res) {
  const txn = await transactionService.getTransaction(req.supabase, req.user.id, req.validated.params.id);
  sendSuccess(res, txn, 'Transaction loaded');
}

export async function create(req, res) {
  const txn = await transactionService.createTransaction(req.supabase, req.user.id, req.validated.body);
  sendSuccess(res, txn, 'Transaction created successfully', 201);
}

export async function update(req, res) {
  const txn = await transactionService.updateTransaction(req.supabase, req.user.id, req.validated.params.id, req.validated.body);
  sendSuccess(res, txn, 'Transaction updated successfully');
}

export async function remove(req, res) {
  const result = await transactionService.deleteTransaction(req.supabase, req.user.id, req.validated.params.id);
  sendSuccess(res, result, 'Transaction deleted successfully');
}
