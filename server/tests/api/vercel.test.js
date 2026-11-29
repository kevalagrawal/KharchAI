// The Vercel entry point exports the full Express app; wildcard CLIENT_URLs
// allow Vercel preview deployments through CORS.
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  process.env.CLIENT_URL = 'https://kharchai.vercel.app,https://kharchai-*.vercel.app';
});
await import('../helpers/setupApp.js');
const { default: handler } = await import('../../api/index.js');
const { isAllowedOrigin } = await import('../../src/app.js');

describe('Vercel deployment', () => {
  it('serves the API from the serverless entry point', async () => {
    const res = await request(handler).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
  });

  it('answers the bare root URL instead of failing', async () => {
    const res = await request(handler).get('/');
    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/API is running/);
  });

  it('allows the production and preview client origins only', async () => {
    expect(isAllowedOrigin('https://kharchai.vercel.app')).toBe(true);
    expect(isAllowedOrigin('https://kharchai-git-main-keval.vercel.app')).toBe(true);
    expect(isAllowedOrigin('https://evil.vercel.app')).toBe(false);
    expect(isAllowedOrigin('https://kharchai-x.vercel.app.evil.com')).toBe(false);
    const res = await request(handler).get('/api/health').set('Origin', 'https://kharchai-abc123.vercel.app');
    expect(res.headers['access-control-allow-origin']).toBe('https://kharchai-abc123.vercel.app');
  });
});
