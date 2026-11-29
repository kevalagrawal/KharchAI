// With no GROQ_API_KEY/GROQ_MODEL configured, AI endpoints must fail
// gracefully (503) while the rest of the API keeps working.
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

describe('AI endpoints without configuration', () => {
  it.each([
    ['/api/ai/financial-summary', {}],
    ['/api/ai/recommendations', {}],
    ['/api/ai/chat', { message: 'How much did I spend?' }],
    ['/api/ai/categorize-expense', { description: 'Uber ride' }],
    ['/api/ai/transaction-tip', { transactionId: 'b7e2d4c1-2222-4d4d-9e9e-000000000009' }],
  ])('%s returns 503', async (path, body) => {
    const res = await request(app).post(path).set(auth()).send(body);
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ success: false });
    expect(res.body.message).toMatch(/not configured/);
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it('still requires authentication', async () => {
    const res = await request(app).post('/api/ai/chat').send({ message: 'hi' });
    expect(res.status).toBe(401);
  });

  it('validates input before anything else', async () => {
    const res = await request(app).post('/api/ai/chat').set(auth()).send({ message: '' });
    expect(res.status).toBe(400);
  });
});
