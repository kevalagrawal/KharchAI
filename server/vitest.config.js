import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    testTimeout: 30_000,
    // Deterministic test env. Explicit empty values stop a local .env from leaking in.
    env: {
      NODE_ENV: 'test',
      SUPABASE_URL: 'https://test-project.supabase.co',
      SUPABASE_ANON_KEY: 'test-anon-key',
      SUPABASE_SERVICE_ROLE_KEY: '',
      GROQ_API_KEY: '',
      GROQ_MODEL: '',
      CLIENT_URL: 'http://localhost:5173',
      RATE_LIMIT_MAX_REQUESTS: '1000',
      AI_RATE_LIMIT_MAX_REQUESTS: '1000',
    },
  },
});
