// Concatenates supabase/migrations/*.sql (in order) into supabase/setup.sql,
// for one-paste setup in the Supabase SQL editor. Run: npm run db:bundle
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'supabase');
const dir = join(root, 'migrations');
const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();

const parts = files.map((f) => `-- >>>>>>>>>> ${f}\n${readFileSync(join(dir, f), 'utf8').trim()}\n`);
const header = `-- Smart Expense Tracker: complete database setup (GENERATED, do not edit).
-- Source: supabase/migrations/*.sql. Regenerate with: npm run db:bundle
-- Paste into Supabase Dashboard -> SQL Editor -> New query -> Run.
-- Run once on a fresh project. Uses Supabase's built-in auth schema.\n\n`;

writeFileSync(join(root, 'setup.sql'), `${header}begin;\n\n${parts.join('\n')}\ncommit;\n`);
console.log(`Wrote supabase/setup.sql from ${files.length} migrations: ${files.join(', ')}`);
