import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { auth, db } from '../helpers/setupApp.js';
import { createApp } from '../../src/app.js';
import { clearAuthCache } from '../../src/middleware/auth.js';

const app = createApp();

beforeEach(() => {
  db.reset();
  clearAuthCache();
});

const range = { startDate: '2026-11-01', endDate: '2026-11-30' };

describe('dashboard', () => {
  it('summary: period totals, savings rate and all-time balance', async () => {
    db.setRpc('get_period_summary', ({ p_start }) => ({
      data: [
        p_start
          ? { total_income: '50000.00', total_expenses: '18500.00', income_count: 2, expense_count: 30 }
          : { total_income: '200000.00', total_expenses: '120000.50', income_count: 8, expense_count: 120 },
      ],
      error: null,
    }));
    const res = await request(app).get('/api/dashboard/summary').query(range).set(auth());
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      totalIncome: 50000,
      totalExpenses: 18500,
      savings: 31500,
      savingsRate: 63,
      transactionCount: 32,
      balance: 79999.5,
    });
  });

  it('summary: savings rate is null when there is no income', async () => {
    db.setRpc('get_period_summary', { data: [{ total_income: '0', total_expenses: '500', income_count: 0, expense_count: 1 }], error: null });
    const res = await request(app).get('/api/dashboard/summary').query(range).set(auth());
    expect(res.body.data.savingsRate).toBeNull();
    expect(res.body.data.savings).toBe(-500);
  });

  it('requires a valid date range', async () => {
    expect((await request(app).get('/api/dashboard/summary').set(auth())).status).toBe(400);
    expect((await request(app).get('/api/dashboard/summary?startDate=2026-12-01&endDate=2026-11-01').set(auth())).status).toBe(400);
    expect((await request(app).get('/api/dashboard/summary?startDate=1990-01-01&endDate=2026-11-01').set(auth())).status).toBe(400);
  });

  it('charts: daily granularity for short ranges plus a 6-month trend', async () => {
    db.setRpc('get_daily_totals', { data: [{ day: '2026-11-01', total_income: '0', total_expenses: '100' }], error: null });
    db.setRpc('get_monthly_totals', { data: [{ month_start: '2026-06-01', total_income: '1000', total_expenses: '400' }], error: null });
    const res = await request(app).get('/api/dashboard/charts').query(range).set(auth());
    expect(res.status).toBe(200);
    expect(res.body.data.granularity).toBe('day');
    expect(res.body.data.incomeExpense).toEqual([{ period: '2026-11-01', income: 0, expenses: 100 }]);
    expect(res.body.data.monthlyTrend[0]).toMatchObject({ month: '2026-06', savings: 600, savingsRate: 60 });
    expect(db.rpc).toHaveBeenCalledWith('get_monthly_totals', { p_start: '2026-06-01', p_end: '2026-11-30' });
  });

  it('charts: monthly granularity for long ranges', async () => {
    db.setRpc('get_monthly_totals', { data: [], error: null });
    const res = await request(app).get('/api/dashboard/charts?startDate=2026-01-01&endDate=2026-12-31').set(auth());
    expect(res.body.data.granularity).toBe('month');
  });

  it('category breakdown: percentages of total expenses', async () => {
    db.setRpc('get_category_breakdown', {
      data: [
        { category_id: 'a', name: 'Food', total: '750', transaction_count: 5 },
        { category_id: 'b', name: 'Rent', total: '250', transaction_count: 1 },
      ],
      error: null,
    });
    const res = await request(app).get('/api/dashboard/category-breakdown').query(range).set(auth());
    expect(res.body.data.total).toBe(1000);
    expect(res.body.data.categories.map((c) => c.percentage)).toEqual([75, 25]);
    expect(db.rpc).toHaveBeenCalledWith('get_category_breakdown', { p_start: '2026-11-01', p_end: '2026-11-30', p_type: 'expense' });
  });
});

describe('analytics', () => {
  it('trends: average daily spend uses elapsed days only', async () => {
    db.setRpc('get_daily_totals', {
      data: [
        { day: '2026-11-01', total_income: '0', total_expenses: '300' },
        { day: '2026-11-02', total_income: '0', total_expenses: '900' },
      ],
      error: null,
    });
    db.queue('transactions', { data: [], error: null });
    const res = await request(app).get('/api/analytics/trends').query({ ...range, today: '2026-11-10' }).set(auth());
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ totalExpenses: 1200, daysCounted: 10, averageDailyExpense: 120, highestExpense: null });
    expect(res.body.data.peakDay).toEqual({ date: '2026-11-02', income: 0, expenses: 900 });
  });

  it('comparison: previous calendar month and per-category deltas', async () => {
    db.setRpc('get_period_summary', ({ p_start }) => ({
      data: [
        p_start === '2026-11-01'
          ? { total_income: '50000', total_expenses: '20000', income_count: 1, expense_count: 10 }
          : { total_income: '50000', total_expenses: '16000', income_count: 1, expense_count: 8 },
      ],
      error: null,
    }));
    db.setRpc('get_category_breakdown', ({ p_start }) => ({
      data:
        p_start === '2026-11-01'
          ? [{ category_id: 'food', name: 'Food', total: '6000', transaction_count: 3 }]
          : [
              { category_id: 'food', name: 'Food', total: '4000', transaction_count: 2 },
              { category_id: 'gym', name: 'Gym', total: '1000', transaction_count: 1 },
            ],
      error: null,
    }));

    const res = await request(app).get('/api/analytics/comparison').query(range).set(auth());
    expect(res.status).toBe(200);
    const { previous, changes, categories } = res.body.data;
    expect(previous).toMatchObject({ startDate: '2026-10-01', endDate: '2026-10-31', totalExpenses: 16000 });
    // savings 34,000 -> 30,000
    expect(changes).toEqual({ income: 0, expenses: 25, savings: -11.76 });
    expect(categories).toEqual([
      expect.objectContaining({ name: 'Food', current: 6000, previous: 4000, change: 2000, changePercent: 50 }),
      expect.objectContaining({ name: 'Gym', current: 0, previous: 1000, change: -1000, changePercent: -100 }),
    ]);
  });

  it('monthly: totals across the range', async () => {
    db.setRpc('get_monthly_totals', {
      data: [
        { month_start: '2026-10-01', total_income: '1000', total_expenses: '500' },
        { month_start: '2026-11-01', total_income: '0', total_expenses: '200' },
      ],
      error: null,
    });
    const res = await request(app).get('/api/analytics/monthly?startDate=2026-10-01&endDate=2026-11-30').set(auth());
    expect(res.body.data.months[1]).toMatchObject({ month: '2026-11', savingsRate: null, savings: -200 });
    expect(res.body.data.totals).toEqual({ totalIncome: 1000, totalExpenses: 700, savings: 300, savingsRate: 30 });
  });

  it('categories: rejects invalid type', async () => {
    const res = await request(app).get('/api/analytics/categories').query({ ...range, type: 'transfer' }).set(auth());
    expect(res.status).toBe(400);
  });

  it('propagates database failures as 500 without leaking internals', async () => {
    db.setRpc('get_period_summary', { data: null, error: { code: 'XX000', message: 'secret internal detail' } });
    const res = await request(app).get('/api/dashboard/summary').query(range).set(auth());
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('secret internal detail');
  });
});
