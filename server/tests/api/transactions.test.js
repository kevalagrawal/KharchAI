import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { opArgs } from '../helpers/mockSupabase.js';
import { ALICE, auth, BOB, db } from '../helpers/setupApp.js';
import { createApp } from '../../src/app.js';
import { clearAuthCache } from '../../src/middleware/auth.js';

const app = createApp();

const FOOD = { id: 'a3f1c3d2-1111-4c4c-8d8d-000000000001', user_id: null, name: 'Food & Dining', type: 'expense', icon: 'utensils', color: '#f97316', is_default: true };
const SALARY = { id: 'a3f1c3d2-1111-4c4c-8d8d-000000000002', user_id: null, name: 'Salary', type: 'income', icon: 'briefcase', color: '#10b981', is_default: true };
const TXN_ID = 'b7e2d4c1-2222-4d4d-9e9e-000000000001';

const txnRow = (overrides = {}) => ({
  id: TXN_ID,
  amount: '250.50',
  type: 'expense',
  description: 'Lunch',
  transaction_date: '2026-11-20',
  payment_method: 'upi',
  created_at: '2026-11-20T10:00:00Z',
  updated_at: '2026-11-20T10:00:00Z',
  category: FOOD,
  ...overrides,
});

const validBody = {
  amount: 250.5,
  type: 'expense',
  categoryId: FOOD.id,
  description: 'Lunch',
  transactionDate: '2026-11-20',
  paymentMethod: 'upi',
};

beforeEach(() => {
  db.reset();
  clearAuthCache();
});

describe('POST /api/transactions', () => {
  it('creates a transaction for the authenticated user, ignoring any client-supplied user_id', async () => {
    db.queue('categories', { data: FOOD, error: null });
    db.queue('transactions', { data: txnRow(), error: null });

    const res = await request(app)
      .post('/api/transactions')
      .set(auth('alice'))
      .send({ ...validBody, user_id: BOB.id, userId: BOB.id });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ success: true, message: 'Transaction created successfully' });
    expect(res.body.data).toMatchObject({ id: TXN_ID, amount: 250.5, type: 'expense', category: { name: 'Food & Dining' } });

    const [insertQuery] = db.queriesWith('transactions', 'insert');
    const [[payload]] = opArgs(insertQuery, 'insert');
    expect(payload.user_id).toBe(ALICE.id);
    expect(payload).not.toHaveProperty('userId');
  });

  it.each([
    [{ amount: -5 }, 'Amount must be greater than 0'],
    [{ amount: 0 }, 'Amount must be greater than 0'],
    [{ amount: 'abc' }, 'Amount must be a number'],
    [{ amount: 10.123 }, 'at most 2 decimal places'],
    [{ type: 'transfer' }, 'Type must be "income" or "expense"'],
    [{ categoryId: 'not-a-uuid' }, 'Invalid id'],
    [{ transactionDate: '2026-02-30' }, 'valid YYYY-MM-DD'],
    [{ paymentMethod: 'barter' }, 'Invalid payment method'],
    [{ description: 'x'.repeat(256) }, '255 characters'],
  ])('rejects invalid input %j', async (override, message) => {
    const res = await request(app).post('/api/transactions').set(auth()).send({ ...validBody, ...override });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain(message);
    expect(db.queriesWith('transactions', 'insert')).toHaveLength(0);
  });

  it('rejects a category whose type does not match', async () => {
    db.queue('categories', { data: SALARY, error: null });
    const res = await request(app).post('/api/transactions').set(auth()).send({ ...validBody, categoryId: SALARY.id });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/income category/);
  });

  it('rejects a category the user cannot see (another user’s category)', async () => {
    db.queue('categories', { data: null, error: null }); // RLS hides it
    const res = await request(app).post('/api/transactions').set(auth()).send(validBody);
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Selected category does not exist');
  });

  it('maps database RLS violations to 403', async () => {
    db.queue('categories', { data: FOOD, error: null });
    db.queue('transactions', { data: null, error: { code: '42501', message: 'new row violates row-level security policy' } });
    const res = await request(app).post('/api/transactions').set(auth()).send(validBody);
    expect(res.status).toBe(403);
    expect(res.body.message).toBe('You do not have permission to perform this action');
  });
});

describe('GET /api/transactions', () => {
  it('applies filters, sorting and pagination, scoped to the user', async () => {
    db.queue('transactions', { data: [txnRow()], error: null, count: 21 });
    const res = await request(app)
      .get('/api/transactions')
      .query({ page: 2, limit: 10, type: 'expense', categoryId: FOOD.id, search: '50%_off', startDate: '2026-11-01', endDate: '2026-11-30', sortBy: 'amount', sortOrder: 'asc' })
      .set(auth());

    expect(res.status).toBe(200);
    expect(res.body.meta.pagination).toEqual({ page: 2, limit: 10, total: 21, totalPages: 3 });
    expect(res.body.data[0].amount).toBe(250.5);

    const [q] = db.queriesWith('transactions', 'select');
    expect(opArgs(q, 'eq')).toEqual(
      expect.arrayContaining([
        ['user_id', ALICE.id],
        ['type', 'expense'],
        ['category_id', FOOD.id],
      ]),
    );
    expect(opArgs(q, 'gte')).toContainEqual(['transaction_date', '2026-11-01']);
    expect(opArgs(q, 'lte')).toContainEqual(['transaction_date', '2026-11-30']);
    expect(opArgs(q, 'ilike')).toContainEqual(['description', '%50\\%\\_off%']); // LIKE wildcards escaped
    expect(opArgs(q, 'order')[0]).toEqual(['amount', { ascending: true }]);
    expect(opArgs(q, 'range')).toEqual([[10, 19]]);
  });

  it('treats empty query parameters as absent', async () => {
    db.queue('transactions', { data: [], error: null, count: 0 });
    const res = await request(app).get('/api/transactions?type=&categoryId=&search=').set(auth());
    expect(res.status).toBe(200);
  });

  it('rejects invalid sort fields and limits', async () => {
    expect((await request(app).get('/api/transactions?sortBy=user_id').set(auth())).status).toBe(400);
    expect((await request(app).get('/api/transactions?limit=1000').set(auth())).status).toBe(400);
    expect((await request(app).get('/api/transactions?startDate=2026-11-10&endDate=2026-11-01').set(auth())).status).toBe(400);
  });

  it('returns an empty page with the real total when the page is out of range', async () => {
    db.queue('transactions', { data: null, error: { code: 'PGRST103', message: 'Requested range not satisfiable' } });
    db.queue('transactions', { data: null, error: null, count: 3 });
    const res = await request(app).get('/api/transactions?page=9').set(auth());
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.meta.pagination.total).toBe(3);
  });
});

describe('single transaction routes', () => {
  it('returns 400 for a malformed id', async () => {
    const res = await request(app).get('/api/transactions/123').set(auth());
    expect(res.status).toBe(400);
  });

  it("returns 404 for another user's transaction (RLS hides it)", async () => {
    db.queue('transactions', { data: null, error: null });
    const res = await request(app).get(`/api/transactions/${TXN_ID}`).set(auth('bob'));
    expect(res.status).toBe(404);
    const [q] = db.queriesWith('transactions', 'select');
    expect(opArgs(q, 'eq')).toContainEqual(['user_id', BOB.id]);
  });

  it('updates a transaction', async () => {
    db.queue('transactions', { data: txnRow(), error: null }, { data: txnRow({ amount: '99.00' }), error: null });
    const res = await request(app).put(`/api/transactions/${TXN_ID}`).set(auth()).send({ amount: 99 });
    expect(res.status).toBe(200);
    expect(res.body.data.amount).toBe(99);
    const [upd] = db.queriesWith('transactions', 'update');
    expect(opArgs(upd, 'update')[0][0]).toEqual({ amount: 99 });
  });

  it('re-validates the category when the type changes', async () => {
    db.queue('transactions', { data: txnRow(), error: null });
    db.queue('categories', { data: FOOD, error: null });
    const res = await request(app).put(`/api/transactions/${TXN_ID}`).set(auth()).send({ type: 'income' });
    expect(res.status).toBe(400);
    expect(db.queriesWith('transactions', 'update')).toHaveLength(0);
  });

  it('rejects an empty update', async () => {
    const res = await request(app).put(`/api/transactions/${TXN_ID}`).set(auth()).send({});
    expect(res.status).toBe(400);
  });

  it('deletes a transaction and 404s when nothing was deleted', async () => {
    db.queue('transactions', { data: [{ id: TXN_ID }], error: null }, { data: [], error: null });
    const ok = await request(app).delete(`/api/transactions/${TXN_ID}`).set(auth());
    expect(ok.status).toBe(200);
    expect(ok.body.message).toBe('Transaction deleted successfully');
    const missing = await request(app).delete(`/api/transactions/${TXN_ID}`).set(auth('bob'));
    expect(missing.status).toBe(404);
  });
});
