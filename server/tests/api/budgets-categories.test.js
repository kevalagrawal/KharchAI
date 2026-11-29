import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { opArgs } from '../helpers/mockSupabase.js';
import { ALICE, auth, db } from '../helpers/setupApp.js';
import { createApp } from '../../src/app.js';
import { clearAuthCache } from '../../src/middleware/auth.js';

const app = createApp();
const CAT_ID = 'c1d2e3f4-3333-4e4e-8f8f-000000000001';
const TARGET_ID = 'c1d2e3f4-3333-4e4e-8f8f-000000000002';
const BUDGET_ID = 'd1e2f3a4-4444-4a4a-9b9b-000000000001';

beforeEach(() => {
  db.reset();
  clearAuthCache();
});

describe('budgets', () => {
  it('computes utilisation and warning levels without double counting', async () => {
    db.setRpc('get_budget_summary', {
      data: [
        { budget_id: 'b0', category_id: null, amount: '20000', spent: '18500', created_at: 'x', updated_at: 'x' },
        { budget_id: 'b1', category_id: 'c1', category_name: 'Food & Dining', amount: '5000', spent: '6000', created_at: 'x', updated_at: 'x' },
        { budget_id: 'b2', category_id: 'c2', category_name: 'Transport', amount: '2000', spent: '1500', created_at: 'x', updated_at: 'x' },
        { budget_id: 'b3', category_id: 'c3', category_name: 'Fun', amount: '1000', spent: '100', created_at: 'x', updated_at: 'x' },
      ],
      error: null,
    });
    db.setRpc('get_period_summary', { data: [{ total_income: '50000', total_expenses: '18500', income_count: 1, expense_count: 9 }], error: null });

    const res = await request(app).get('/api/budgets/summary?month=11&year=2026').set(auth());
    expect(res.status).toBe(200);
    const { overall, categoryBudgets, totals, alerts } = res.body.data;

    expect(overall).toMatchObject({ amount: 20000, spent: 18500, remaining: 1500, percentUsed: 92.5, status: 'critical' });
    expect(categoryBudgets.map((b) => [b.category.name, b.percentUsed, b.status])).toEqual([
      ['Food & Dining', 120, 'exceeded'],
      ['Transport', 75, 'approaching'],
      ['Fun', 10, 'normal'],
    ]);
    expect(categoryBudgets[0].remaining).toBe(-1000);
    // Overall is not the sum of category budgets; unbudgeted = total - category spend
    expect(totals).toEqual({ totalSpent: 18500, categoryBudgetTotal: 8000, categoryBudgetSpent: 7600, unbudgetedSpent: 10900 });
    expect(alerts).toHaveLength(3);
    expect(db.rpc).toHaveBeenCalledWith('get_period_summary', { p_start: '2026-11-01', p_end: '2026-11-30' });
    expect(db.rpc).toHaveBeenCalledWith('get_budget_summary', { p_month: 11, p_year: 2026 });
  });

  it('requires a valid month and year', async () => {
    expect((await request(app).get('/api/budgets/summary?month=13&year=2026').set(auth())).status).toBe(400);
    expect((await request(app).get('/api/budgets').set(auth())).status).toBe(400);
  });

  it('creates an overall budget for the authenticated user', async () => {
    db.queue('budgets', { data: { id: BUDGET_ID, category_id: null, amount: '20000.00', month: 11, year: 2026 }, error: null });
    const res = await request(app).post('/api/budgets').set(auth()).send({ amount: 20000, month: 11, year: 2026 });
    expect(res.status).toBe(201);
    const [q] = db.queriesWith('budgets', 'insert');
    expect(opArgs(q, 'insert')[0][0]).toEqual({ user_id: ALICE.id, category_id: null, amount: 20000, month: 11, year: 2026, label: null });
  });

  it('returns 409 for duplicate budgets', async () => {
    db.queue('budgets', { data: null, error: { code: '23505', message: 'duplicate key' } });
    const res = await request(app).post('/api/budgets').set(auth()).send({ amount: 100, month: 11, year: 2026 });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/overall budget already exists/);
  });

  it('requires a description when the budget category is "Other", and stores it', async () => {
    const other = { id: CAT_ID, type: 'expense', name: 'Other', user_id: null, is_default: true };
    db.queue('categories', { data: other, error: null });
    const missing = await request(app).post('/api/budgets').set(auth()).send({ amount: 500, month: 11, year: 2026, categoryId: CAT_ID });
    expect(missing.status).toBe(400);
    expect(missing.body.message).toMatch(/what this "Other" budget is for/);

    db.queue('categories', { data: other, error: null });
    db.queue('budgets', { data: { id: BUDGET_ID, category_id: CAT_ID, label: 'Gym membership', amount: '500', month: 11, year: 2026, category: other }, error: null });
    const ok = await request(app).post('/api/budgets').set(auth()).send({ amount: 500, month: 11, year: 2026, categoryId: CAT_ID, label: '  Gym membership ' });
    expect(ok.status).toBe(201);
    expect(ok.body.data.label).toBe('Gym membership');
    const [q] = db.queriesWith('budgets', 'insert');
    expect(opArgs(q, 'insert')[0][0].label).toBe('Gym membership');
  });

  it('shows the description in budget alerts and sorts "Other" last', async () => {
    db.setRpc('get_budget_summary', {
      data: [
        { budget_id: 'b1', category_id: 'o', category_name: 'Other', label: 'Gym', amount: '1000', spent: '950' },
        { budget_id: 'b2', category_id: 'f', category_name: 'Food & Dining', label: null, amount: '5000', spent: '100' },
      ],
      error: null,
    });
    db.setRpc('get_period_summary', { data: [{ total_income: '0', total_expenses: '1050', income_count: 0, expense_count: 2 }], error: null });
    const res = await request(app).get('/api/budgets/summary?month=11&year=2026').set(auth());
    expect(res.body.data.categoryBudgets.map((b) => b.category.name)).toEqual(['Food & Dining', 'Other']);
    expect(res.body.data.alerts[0].name).toBe('Other · Gym');
  });

  it('explains clearly when the database is missing a migration (e.g. budgets.label)', async () => {
    db.queue('budgets', { data: null, error: { code: '42703', message: 'column budgets.label does not exist' } });
    const res = await request(app).post('/api/budgets').set(auth()).send({ amount: 100, month: 11, year: 2026 });
    expect(res.status).toBe(500);
    expect(res.body.message).toMatch(/database needs a recent update/);
    expect(res.body.error).toContain('budgets.label');
  });

  it('rejects budgets on income categories', async () => {
    db.queue('categories', { data: { id: CAT_ID, type: 'income', name: 'Salary' }, error: null });
    const res = await request(app).post('/api/budgets').set(auth()).send({ amount: 100, month: 11, year: 2026, categoryId: CAT_ID });
    expect(res.status).toBe(400);
  });

  it('404s when updating a budget the user does not own', async () => {
    db.queue('budgets', { data: null, error: null });
    const res = await request(app).put(`/api/budgets/${BUDGET_ID}`).set(auth()).send({ amount: 10 });
    expect(res.status).toBe(404);
  });
});

describe('categories', () => {
  it('lists categories with usage counts', async () => {
    db.queue('categories', {
      data: [{ id: CAT_ID, user_id: null, name: 'Food & Dining', type: 'expense', icon: 'utensils', color: '#f97316', is_default: true, transactions: [{ count: 4 }] }],
      error: null,
    });
    const res = await request(app).get('/api/categories?type=expense').set(auth());
    expect(res.status).toBe(200);
    expect(res.body.data[0]).toMatchObject({ name: 'Food & Dining', isDefault: true, transactionCount: 4 });
  });

  it('rejects duplicate names (case-insensitive)', async () => {
    db.queue('categories', { data: [{ id: CAT_ID }], error: null });
    const res = await request(app).post('/api/categories').set(auth()).send({ name: 'food & dining', type: 'expense' });
    expect(res.status).toBe(409);
  });

  it('forbids modifying default categories', async () => {
    db.queue('categories', { data: { id: CAT_ID, user_id: null, is_default: true, name: 'Food', type: 'expense' }, error: null });
    const res = await request(app).put(`/api/categories/${CAT_ID}`).set(auth()).send({ name: 'Groceries' });
    expect(res.status).toBe(403);
  });

  it('blocks deleting a category in use unless a reassignment target is given', async () => {
    const own = { id: CAT_ID, user_id: ALICE.id, is_default: false, name: 'Coffee', type: 'expense' };
    db.queue('categories', { data: own, error: null });
    db.queue('transactions', { data: null, error: null, count: 3 });
    const blocked = await request(app).delete(`/api/categories/${CAT_ID}`).set(auth());
    expect(blocked.status).toBe(409);
    expect(blocked.body.details).toEqual({ transactionCount: 3 });

    db.queue('categories', { data: own, error: null });
    db.queue('transactions', { data: null, error: null, count: 3 });
    db.setRpc('reassign_and_delete_category', { data: 3, error: null });
    const ok = await request(app).delete(`/api/categories/${CAT_ID}?reassignTo=${TARGET_ID}`).set(auth());
    expect(ok.status).toBe(200);
    expect(ok.body.data.reassignedTransactions).toBe(3);
    expect(db.rpc).toHaveBeenCalledWith('reassign_and_delete_category', { p_category_id: CAT_ID, p_target_category_id: TARGET_ID });
  });

  it('surfaces database errors from the reassignment function', async () => {
    db.queue('categories', { data: { id: CAT_ID, user_id: ALICE.id, is_default: false, name: 'Coffee', type: 'expense' }, error: null });
    db.queue('transactions', { data: null, error: null, count: 1 });
    db.setRpc('reassign_and_delete_category', { data: null, error: { code: '22023', message: 'Target category must be of the same type' } });
    const res = await request(app).delete(`/api/categories/${CAT_ID}?reassignTo=${TARGET_ID}`).set(auth());
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Target category must be of the same type');
  });
});
