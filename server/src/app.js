import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { config } from './config/env.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { requestLogger } from './middleware/requestLogger.js';
import apiRoutes from './routes/index.js';

// CLIENT_URL entries may contain "*" wildcards, e.g. https://kharchai-*.vercel.app
// (Vercel preview deployments get a unique URL each time).
const originMatchers = config.clientUrls.map((entry) =>
  entry.includes('*')
    ? new RegExp(`^${entry.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-z0-9-]+')}$`, 'i')
    : entry,
);

export function isAllowedOrigin(origin) {
  return originMatchers.some((m) => (typeof m === 'string' ? m === origin : m.test(origin)));
}

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1); // correct client IPs behind one proxy (rate limiting)

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        // Requests without an Origin header (curl, Postman, server-to-server) are allowed;
        // browsers are only allowed from the configured client URLs.
        if (!origin || isAllowedOrigin(origin)) return callback(null, true);
        return callback(null, false);
      },
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 600,
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  if (!config.isTest) app.use(requestLogger);

  // Friendly response for the bare root URL (e.g. the Vercel deployment link).
  app.get('/', (_req, res) => {
    res.json({
      success: true,
      message: 'KharchAI API is running. All endpoints live under /api (try /api/health).',
      data: { health: '/api/health' },
    });
  });

  app.use('/api', apiLimiter, apiRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
