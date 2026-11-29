// AI endpoints with Groq configured but the SDK mocked: verifies the
// context sent to the model, response parsing, and error handling.
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { create } = vi.hoisted(() => {
  process.env.GROQ_API_KEY = 'test-groq-key';
  process.env.GROQ_MODEL = 'test-model';
  return { create: vi.fn() };
});

vi.mock('groq-sdk', async (importOriginal) => {
  const actual = await importOriginal();
  const Real = actual.default;
  class MockGroq extends Real {
    constructor(opts) {
      super(opts);
      this.chat = { completions: { create } };
    }
  }
  return { ...actual, default: MockGroq };
});

const { auth, db } = await import('../helpers/setupApp.js');
const { createApp } = await import('../../src/app.js');
const { clearAuthCache } = await import('../../src/middleware/auth.js');
const Groq = (await import('groq-sdk')).default;

const app = createApp();
const completion = (content) => ({ choices: [{ message: { content } }] });

function seedFinancialData({ empty = false } = {}) {
  db.queue('profiles', { data: { id: 'x', currency: 'INR' }, error: null });
  db.setRpc('get_period_summary', {
    data: [empty ? { total_income: '0', total_expenses: '0', income_count: 0, expense_count: 0 } : { total_income: '50000', total_expenses: '18500', income_count: 1, expense_count: 12 }],
    error: null,
  });
  db.setRpc('get_category_breakdown', {
    data: empty ? [] : [{ category_id: 'f', name: 'Food & Dining', total: '5920', transaction_count: 6 }],
    error: null,
  });
  db.setRpc('get_monthly_totals', { data: [], error: null });
  db.setRpc('get_budget_summary', { data: [], error: null });
}

beforeEach(() => {
  db.reset();
  clearAuthCache();
  create.mockReset();
});

describe('POST /api/ai/financial-summary', () => {
  it('sends only aggregated context and returns parsed JSON', async () => {
    seedFinancialData();
    create.mockResolvedValue(
      completion('{"summary":"You spent ₹18,500.00.","unusualExpenses":["Food rose 40%"],"savingTips":["Cook at home more often."]}'),
    );

    const res = await request(app).post('/api/ai/financial-summary').set(auth()).send({ today: '2026-11-15' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      insufficientData: false,
      summary: 'You spent ₹18,500.00.',
      unusualExpenses: ['Food rose 40%'],
      savingTips: ['Cook at home more often.'],
      // highest category comes from the database, not the model
      highestCategory: { name: 'Food & Dining', amount: 5920, sharePercent: 100 },
    });
    expect(res.body.data.period).toMatchObject({ startDate: '2026-11-01', endDate: '2026-11-30' });

    const args = create.mock.calls[0][0];
    expect(args.model).toBe('test-model');
    expect(args.response_format).toEqual({ type: 'json_object' });
    const userMsg = args.messages.find((m) => m.role === 'user').content;
    expect(userMsg).toContain('FINANCIAL_CONTEXT');
    expect(userMsg).toContain('"expenses":18500');
    expect(userMsg).toContain('focusCategoryTrends');
    expect(userMsg).toContain('"priorPeriodsWithExpenses":3');
    expect(userMsg).not.toContain('test-groq-key');
    expect(args.messages[0].content).toMatch(/Use ONLY facts/);
  });

  it('does not call the model when the user has no data', async () => {
    seedFinancialData({ empty: true });
    const res = await request(app).post('/api/ai/financial-summary').set(auth()).send({});
    expect(res.status).toBe(200);
    expect(res.body.data.insufficientData).toBe(true);
    expect(create).not.toHaveBeenCalled();
  });

  it('returns 502 on invalid JSON from the model', async () => {
    seedFinancialData();
    create.mockResolvedValue(completion('Sure! Here is your summary...'));
    const res = await request(app).post('/api/ai/financial-summary').set(auth()).send({});
    expect(res.status).toBe(502);
    expect(res.body.error).toBe('ai_invalid_json');
  });

  it('returns 502 on an empty response', async () => {
    seedFinancialData();
    create.mockResolvedValue(completion('   '));
    const res = await request(app).post('/api/ai/financial-summary').set(auth()).send({});
    expect(res.status).toBe(502);
    expect(res.body.error).toBe('ai_empty_response');
  });
});

describe('automatic recovery from flaky model output', () => {
  it('retries once when the first reply is not valid JSON', async () => {
    seedFinancialData();
    create
      .mockResolvedValueOnce(completion('Sure! Here you go: summary is good'))
      .mockResolvedValueOnce(completion('Here is the JSON: {"summary":"Spent ₹18,500.00.","unusualExpenses":[],"savingTips":["Cook at home."]} hope it helps'));
    const res = await request(app).post('/api/ai/financial-summary').set(auth()).send({});
    expect(res.status).toBe(200);
    expect(res.body.data.summary).toBe('Spent ₹18,500.00.');
    expect(create).toHaveBeenCalledTimes(2);
    // retry drops JSON mode and asks for a larger budget
    expect(create.mock.calls[1][0].response_format).toBeUndefined();
    expect(create.mock.calls[1][0].max_completion_tokens).toBeGreaterThan(create.mock.calls[0][0].max_completion_tokens);
  });

  it("recovers from Groq's json_validate_failed error", async () => {
    seedFinancialData();
    create
      .mockRejectedValueOnce(new Groq.BadRequestError(400, { error: { code: 'json_validate_failed' } }, 'json_validate_failed: Failed to generate JSON', new Headers()))
      .mockResolvedValueOnce(completion('{"recommendations":[{"title":"Trim dining","detail":"Food is ₹5,920.00.","priority":"high"}],"note":""}'));
    const res = await request(app).post('/api/ai/recommendations').set(auth()).send({});
    expect(res.status).toBe(200);
    expect(res.body.data.recommendations[0].title).toBe('Trim dining');
  });

  it('retries a chat reply that was cut off before any content', async () => {
    seedFinancialData();
    create
      .mockResolvedValueOnce({ choices: [{ message: { content: '' }, finish_reason: 'length' }] })
      .mockResolvedValueOnce(completion('You spent ₹18,500.00 this month.'));
    const res = await request(app).post('/api/ai/chat').set(auth()).send({ message: 'How much did I spend?' });
    expect(res.status).toBe(200);
    expect(res.body.data.reply).toBe('You spent ₹18,500.00 this month.');
  });
});

describe('Groq failure modes', () => {
  const headers = new Headers();
  it.each([
    ['rate limit', () => new Groq.RateLimitError(429, { message: 'slow down' }, 'slow down', headers), 429],
    ['bad key', () => new Groq.AuthenticationError(401, { message: 'bad key' }, 'bad key', headers), 502],
    ['bad model', () => new Groq.NotFoundError(404, { message: 'model not found' }, 'model', headers), 502],
    ['timeout', () => new Groq.APIConnectionTimeoutError({ message: 'timed out' }), 504],
    ['network', () => new Groq.APIConnectionError({ message: 'ECONNRESET' }), 503],
    ['unknown', () => new Error('boom'), 502],
  ])('%s → %i', async (_label, makeError, status) => {
    seedFinancialData();
    create.mockRejectedValue(makeError());
    const res = await request(app).post('/api/ai/chat').set(auth()).send({ message: 'What did I spend?' });
    expect(res.status).toBe(status);
    expect(res.body.success).toBe(false);
    expect(JSON.stringify(res.body)).not.toContain('test-groq-key');
  });
});

describe('POST /api/ai/chat', () => {
  it('includes history and strips reasoning blocks', async () => {
    seedFinancialData();
    create.mockResolvedValue(completion('<think>internal</think>You spent ₹5,920.00 on food this month.'));
    const res = await request(app)
      .post('/api/ai/chat')
      .set(auth())
      .send({ message: 'And food?', history: [{ role: 'user', content: 'Hi' }, { role: 'assistant', content: 'Hello!' }] });
    expect(res.status).toBe(200);
    expect(res.body.data.reply).toBe('You spent ₹5,920.00 on food this month.');
    const { messages } = create.mock.calls[0][0];
    expect(messages.map((m) => m.role)).toEqual(['system', 'user', 'assistant', 'user']);
    expect(messages[0].content).toContain('Food & Dining');
  });

  it('rejects oversized history', async () => {
    const history = Array.from({ length: 11 }, () => ({ role: 'user', content: 'x' }));
    const res = await request(app).post('/api/ai/chat').set(auth()).send({ message: 'q', history });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/ai/transaction-tip', () => {
  const TXN_ID = 'b7e2d4c1-2222-4d4d-9e9e-000000000009';
  const txnRow = {
    id: TXN_ID,
    amount: '1200.00',
    type: 'expense',
    description: 'Dinner with friends',
    transaction_date: '2026-11-20',
    payment_method: 'upi',
    category: { id: 'f', name: 'Food & Dining', type: 'expense', icon: 'utensils', color: '#f97316', is_default: true },
  };

  it('returns a short tip grounded in the category figures', async () => {
    seedFinancialData();
    db.queue('transactions', { data: txnRow, error: null });
    create.mockResolvedValue(completion('{"tip":"Food & Dining is at ₹5,920.00 this month; cooking two dinners at home weekly could save around ₹1,500."}'));

    const res = await request(app).post('/api/ai/transaction-tip').set(auth()).send({ transactionId: TXN_ID });
    expect(res.status).toBe(200);
    expect(res.body.data.tip).toMatch(/₹5,920\.00/);
    expect(res.body.data.facts).toMatchObject({ category: 'Food & Dining', categoryMonthToDate: 5920 });
    const userMsg = create.mock.calls[0][0].messages[1].content;
    expect(userMsg).toContain('"categoryMonthToDate":5920');
    expect(userMsg).toContain('"amount":1200');
  });

  it("404s for a transaction the user can't see", async () => {
    seedFinancialData();
    db.queue('transactions', { data: null, error: null });
    const res = await request(app).post('/api/ai/transaction-tip').set(auth()).send({ transactionId: TXN_ID });
    expect(res.status).toBe(404);
    expect(create).not.toHaveBeenCalled();
  });
});

describe('POST /api/ai/categorize-expense', () => {
  const cats = [
    { id: 'c-food', name: 'Food & Dining', type: 'expense', icon: 'utensils', color: '#f97316' },
    { id: 'c-trans', name: 'Transportation', type: 'expense', icon: 'car', color: '#3b82f6' },
  ];

  it('returns a suggestion that matches a real category', async () => {
    db.queue('categories', { data: cats, error: null });
    create.mockResolvedValue(completion('{"category":"transportation","confidence":"high"}'));
    const res = await request(app).post('/api/ai/categorize-expense').set(auth()).send({ description: 'Uber ride' });
    expect(res.status).toBe(200);
    expect(res.body.data.suggestion).toEqual({ categoryId: 'c-trans', name: 'Transportation', icon: 'car', color: '#3b82f6', confidence: 'high' });
  });

  it('returns null when the model picks a category that does not exist', async () => {
    db.queue('categories', { data: cats, error: null });
    create.mockResolvedValue(completion('{"category":"Crypto","confidence":"high"}'));
    const res = await request(app).post('/api/ai/categorize-expense').set(auth()).send({ description: 'Bitcoin' });
    expect(res.body.data.suggestion).toBeNull();
  });
});
