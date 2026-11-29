#!/usr/bin/env node
// One command that checks everything at once and prints a single summary:
//   npm run verify
// Server: lint + tests (API, auth, RLS on real Postgres, AI handling)
// Client: lint + tests (forms, routing, dashboard, AI UI) + production build
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const steps = [
  { name: 'Server lint', cwd: 'server', cmd: 'npx eslint .' },
  { name: 'Server tests', cwd: 'server', cmd: 'npx vitest run' },
  { name: 'Client lint', cwd: 'client', cmd: 'npx eslint . --quiet' },
  { name: 'Client tests', cwd: 'client', cmd: 'npx vitest run' },
  { name: 'Client build', cwd: 'client', cmd: 'npx vite build' },
];

// Strip ANSI colours so we can read counts from the output.
const plain = (s) => s.replace(/\x1b\[[0-9;]*m/g, '');

const results = [];
for (const step of steps) {
  console.log(`→ ${step.name}…`);
  const start = Date.now();
  const run = spawnSync(step.cmd, { cwd: join(root, step.cwd), shell: true, encoding: 'utf8', env: { ...process.env, FORCE_COLOR: '0' } });
  const out = plain(`${run.stdout ?? ''}\n${run.stderr ?? ''}`);
  const tests = out.match(/Tests\s+(\d+ passed[^\n]*)/)?.[1];
  results.push({ ...step, ok: run.status === 0, ms: Date.now() - start, detail: tests ?? (run.status === 0 ? 'ok' : 'failed'), out });
}

console.log('\nKharchAI verification');
console.log('─'.repeat(52));
for (const r of results) {
  console.log(`${r.ok ? '✔' : '✖'} ${r.name.padEnd(14)} ${r.detail.padEnd(26)} ${(r.ms / 1000).toFixed(1)}s`);
}
console.log('─'.repeat(52));

const failed = results.filter((r) => !r.ok);
if (failed.length) {
  for (const f of failed) {
    console.log(`\n✖ ${f.name} output (last 40 lines):\n${f.out.trim().split('\n').slice(-40).join('\n')}`);
  }
  console.log(`\n${failed.length} check(s) failed.`);
  process.exit(1);
}
console.log('All checks passed.');
