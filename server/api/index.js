// Vercel serverless entry point: the whole Express API runs as one function.
// vercel.json rewrites every path here; Express still sees the original
// URL (e.g. /api/transactions), so the existing /api routes work unchanged.
// For local development use `npm run dev` (src/server.js) instead.
import { createApp } from '../src/app.js';

const app = createApp();

export default app;
