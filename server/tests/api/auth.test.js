import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { ALICE, auth, createUserClient, db, getUser } from '../helpers/setupApp.js';
import { createApp } from '../../src/app.js';
import { clearAuthCache } from '../../src/middleware/auth.js';

const app = createApp();

beforeEach(() => {
  db.reset();
  clearAuthCache();
  getUser.mockClear();
  createUserClient.mockClear();
});

describe('authentication middleware', () => {
  it('serves /api/health without authentication', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ success: true, data: { status: 'ok', aiEnabled: false } });
  });

  it('rejects requests without an Authorization header', async () => {
    const res = await request(app).get('/api/transactions');
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ success: false, message: 'Missing or malformed Authorization header' });
  });

  it('rejects malformed Authorization headers', async () => {
    const res = await request(app).get('/api/transactions').set('Authorization', 'Basic abc');
    expect(res.status).toBe(401);
  });

  it('rejects invalid or expired tokens', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer forged');
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('auth:invalid_token');
  });

  it('returns 503 when Supabase Auth is unreachable', async () => {
    getUser.mockRejectedValueOnce(new Error('ECONNREFUSED'));
    const res = await request(app).get('/api/auth/me').set(auth());
    expect(res.status).toBe(503);
  });

  it('accepts a valid token and runs queries with that user’s token (RLS)', async () => {
    db.queue('profiles', {
      data: { id: ALICE.id, full_name: 'Alice', email: ALICE.email, currency: 'INR', created_at: 'x', updated_at: 'x' },
      error: null,
    });
    const res = await request(app).get('/api/auth/me').set(auth());
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: ALICE.id, fullName: 'Alice', currency: 'INR' });
    expect(createUserClient).toHaveBeenCalledWith('token-alice');
  });

  it('caches token verification briefly', async () => {
    await request(app).get('/api/categories').set(auth());
    await request(app).get('/api/categories').set(auth());
    expect(getUser).toHaveBeenCalledTimes(1);
  });

  it('self-heals a missing profile row', async () => {
    db.queue(
      'profiles',
      { data: null, error: null },
      { data: { id: ALICE.id, full_name: null, email: ALICE.email, currency: 'INR' }, error: null },
    );
    const res = await request(app).get('/api/auth/me').set(auth());
    expect(res.status).toBe(200);
    const insert = db.queriesWith('profiles', 'insert')[0];
    expect(insert.ops.find(([m]) => m === 'insert')[1][0]).toMatchObject({ id: ALICE.id });
  });

  it('validates profile updates', async () => {
    const res = await request(app).put('/api/auth/me').set(auth()).send({ currency: 'XYZ' });
    expect(res.status).toBe(400);
    expect(res.body.details[0].field).toBe('body.currency');
  });
});

describe('general API behaviour', () => {
  it('returns JSON 404 for unknown routes', async () => {
    const res = await request(app).get('/api/nope').set(auth());
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('rejects invalid JSON bodies', async () => {
    const res = await request(app)
      .post('/api/transactions')
      .set(auth())
      .set('Content-Type', 'application/json')
      .send('{"amount": ');
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/not valid JSON/);
  });

  it('enforces a request size limit', async () => {
    const res = await request(app)
      .post('/api/transactions')
      .set(auth())
      .send({ description: 'x'.repeat(200_000) });
    expect(res.status).toBe(413);
  });

  it('only allows CORS from the configured client origin', async () => {
    const ok = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    const bad = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(bad.headers['access-control-allow-origin']).toBeUndefined();
  });
});
