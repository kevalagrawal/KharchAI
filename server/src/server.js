import { createApp } from './app.js';
import { config } from './config/env.js';

const app = createApp();

const server = app.listen(config.port, () => {
  console.log(`[server] Smart Expense Tracker API listening on http://localhost:${config.port}/api (${config.nodeEnv})`);
  console.log(`[server] Allowed client origins: ${config.clientUrls.join(', ')}`);
  if (!config.ai.enabled) {
    console.warn('[server] GROQ_API_KEY / GROQ_MODEL not set: AI endpoints will return 503. Everything else works.');
  }
});

function shutdown(signal) {
  console.log(`[server] ${signal} received, shutting down...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  console.error('[server] Unhandled promise rejection:', reason);
});
