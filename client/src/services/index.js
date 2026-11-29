// API service layer: one function per backend endpoint. Components never
// call axios directly.
import { request } from './api';

const get = (url, params) => request({ method: 'get', url, params }).then((r) => r.data);
const getWithMeta = (url, params) => request({ method: 'get', url, params });
const post = (url, data) => request({ method: 'post', url, data });
const put = (url, data) => request({ method: 'put', url, data });
const del = (url, params) => request({ method: 'delete', url, params });

export const healthService = {
  check: () => get('/health'),
};

export const profileService = {
  me: () => get('/auth/me'),
  update: (data) => put('/auth/me', data),
};

export const transactionService = {
  list: (params) => getWithMeta('/transactions', params),
  get: (id) => get(`/transactions/${id}`),
  create: (data) => post('/transactions', data),
  update: (id, data) => put(`/transactions/${id}`, data),
  remove: (id) => del(`/transactions/${id}`),
};

export const categoryService = {
  list: (params) => get('/categories', params),
  create: (data) => post('/categories', data),
  update: (id, data) => put(`/categories/${id}`, data),
  remove: (id, reassignTo) => del(`/categories/${id}`, reassignTo ? { reassignTo } : undefined),
};

export const budgetService = {
  list: (params) => get('/budgets', params),
  summary: (params) => get('/budgets/summary', params),
  create: (data) => post('/budgets', data),
  update: (id, data) => put(`/budgets/${id}`, data),
  remove: (id) => del(`/budgets/${id}`),
};

export const dashboardService = {
  summary: (range) => get('/dashboard/summary', range),
  charts: (range) => get('/dashboard/charts', range),
  recentTransactions: (limit = 6) => get('/dashboard/recent-transactions', { limit }),
  categoryBreakdown: (range) => get('/dashboard/category-breakdown', range),
};

export const analyticsService = {
  monthly: (range) => get('/analytics/monthly', range),
  categories: (range, type = 'expense') => get('/analytics/categories', { ...range, type }),
  trends: (range) => get('/analytics/trends', range),
  comparison: (range) => get('/analytics/comparison', range),
};

export const aiService = {
  summary: (body) => post('/ai/financial-summary', body).then((r) => r.data),
  recommendations: (body) => post('/ai/recommendations', body).then((r) => r.data),
  chat: (body) => post('/ai/chat', body).then((r) => r.data),
  categorize: (body) => post('/ai/categorize-expense', body).then((r) => r.data),
  transactionTip: (transactionId) => post('/ai/transaction-tip', { transactionId }).then((r) => r.data),
};
