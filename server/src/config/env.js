// Loads and validates environment variables once at startup.
// The process exits with a clear message if required values are missing.
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ quiet: true });

const optionalString = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() ? v.trim() : undefined));

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  // Comma-separated list of allowed browser origins.
  CLIENT_URL: z.string().default('http://localhost:5173'),

  SUPABASE_URL: z.url({ message: 'SUPABASE_URL must be your Supabase project URL, e.g. https://xyz.supabase.co' }),
  // Legacy "anon" key or the newer "publishable" key — both work here.
  SUPABASE_ANON_KEY: z.string().trim().min(1, 'SUPABASE_ANON_KEY is required'),
  // Optional and currently unused by any request path. Never sent to clients.
  SUPABASE_SERVICE_ROLE_KEY: optionalString,

  // AI is optional at startup: without these, AI endpoints return 503 and
  // the rest of the app keeps working.
  GROQ_API_KEY: optionalString,
  GROQ_MODEL: optionalString,
  AI_TEMPERATURE: z.coerce.number().min(0).max(2).default(0.3),
  AI_MAX_TOKENS: z.coerce.number().int().min(64).max(32768).default(1500),
  AI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(30000),

  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(1000),
  AI_RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(20),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
  console.error(`\n[config] Invalid or missing environment variables:\n${lines.join('\n')}\n`);
  console.error('[config] Copy server/.env.example to server/.env and fill in the values. See README.md.\n');
  process.exit(1);
}

const env = parsed.data;

export const config = Object.freeze({
  nodeEnv: env.NODE_ENV,
  isProduction: env.NODE_ENV === 'production',
  isTest: env.NODE_ENV === 'test',
  port: env.PORT,
  clientUrls: env.CLIENT_URL.split(',').map((u) => u.trim().replace(/\/$/, '')).filter(Boolean),
  supabase: Object.freeze({
    url: env.SUPABASE_URL,
    anonKey: env.SUPABASE_ANON_KEY,
    serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
  }),
  ai: Object.freeze({
    apiKey: env.GROQ_API_KEY,
    model: env.GROQ_MODEL,
    temperature: env.AI_TEMPERATURE,
    maxTokens: env.AI_MAX_TOKENS,
    timeoutMs: env.AI_TIMEOUT_MS,
    enabled: Boolean(env.GROQ_API_KEY && env.GROQ_MODEL),
  }),
  rateLimit: Object.freeze({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.RATE_LIMIT_MAX_REQUESTS,
    aiMax: env.AI_RATE_LIMIT_MAX_REQUESTS,
  }),
});
