# KharchAI: Smart Expense Tracker

A full-stack personal finance app for tracking income and expenses, setting monthly budgets, exploring analytics, and getting AI-powered insights grounded in your own data.

- **Frontend:** React 19 + Vite, Tailwind CSS v4, React Router, Recharts, React Hook Form
- **Backend:** Node.js + Express 5 REST API, Zod validation
- **Database & Auth:** Supabase (PostgreSQL, Auth, Row Level Security)
- **AI:** Groq (configurable model), called only from the backend

---

## Contents

1. [Features](#1-features)
2. [Architecture & security model](#2-architecture--security-model)
3. [Folder structure](#3-folder-structure)
4. [Prerequisites](#4-prerequisites)
5. [Quick start](#5-quick-start)
6. [Supabase project setup](#6-supabase-project-setup)
7. [Database schema & migrations](#7-database-schema--migrations)
8. [Supabase Auth configuration](#8-supabase-auth-configuration)
9. [Groq API key & model](#9-groq-api-key--model)
10. [Environment variables](#10-environment-variables)
11. [Running the app](#11-running-the-app)
12. [Testing & linting](#12-testing--linting)
13. [API reference](#13-api-reference)
14. [Calculation rules](#14-calculation-rules)
15. [Troubleshooting](#15-troubleshooting)
16. [Deploying to Vercel](#16-deploying-to-vercel)

---

## 1. Features

| Area | What you get |
| --- | --- |
| **Auth** | Email/password sign-up and sign-in, forgot/reset password, persistent sessions, protected routes, logout |
| **Dashboard** | Month picker (any of the last 24 months) plus presets; total balance, overall (all-time) spending, period income/expenses with change vs the previous period, savings and savings rate; a yearly spending bar chart (click a month to select it); quick actions; recent activity with view/edit/delete/repeat; income vs expense chart; category donut; 6-month trend; recent transactions; budget utilisation; AI summary; shared date filter (this week / this month / last month / last 3 months / this year / custom) |
| **Transactions** | Create, edit, view, delete; search; filter by type, category, payment method and date range; sort by date or amount; pagination; optional AI category suggestion |
| **Categories** | 18 default categories (12 expense, 6 income); add, edit and delete custom categories with icon and colour; deleting a category in use requires moving its transactions to another category (done atomically) |
| **Budgets** | One overall budget plus per-category budgets per month; amount, spent, remaining and % used; warnings at 70% / 90% / 100% |
| **Analytics** | Monthly income vs expenses, category pie, daily expenses, monthly savings, top categories, highest expense, average daily spend, comparison with the previous period |
| **AI Insights** | Spending summary with the highest category (computed from the database), unusual or increasing expenses (from category trends vs the previous periods), concise money-saving tips, recommendations, a chat assistant, and expense categorisation. All grounded in SQL aggregates. A floating **KharchAI** chatbot (bottom-right) offers chat and one-click insights on every page |

---

## 2. Architecture & security model

```
Browser (React)                         Express API                         Supabase
───────────────                         ───────────                         ────────
supabase-js ── sign in / sign up ─────────────────────────────────────────▶ Auth
     │  (access token, auto-refresh)
     ▼
axios ── Authorization: Bearer <JWT> ─▶ authenticate middleware
                                         • verifies token with Supabase Auth
                                         • req.user = verified user (never client input)
                                         • req.supabase = client carrying the user's JWT
                                        Zod validation → controllers → services
                                         • queries & SQL functions (RPC) ──────▶ Postgres + RLS
                                         • AI: aggregates only ─▶ Groq            (auth.uid() = user)
```

- **Row Level Security everywhere.** The API never uses the service-role key for user requests. Every query runs with the user's own JWT, so Postgres RLS (`auth.uid()`) limits it to that user's rows. Services also filter by `user_id` as an extra layer of protection.
- **Ownership is enforced in the database.** Triggers reject a transaction or budget that points to another user's category, or to a category of the wrong type. This holds even if the API is bypassed.
- **Server-side aggregation.** Totals, breakdowns, monthly/daily series and budget usage are computed by `SECURITY INVOKER` SQL functions, so they also respect RLS.
- **AI isolation.** The LLM receives only a compact JSON of aggregates for the signed-in user, plus structured instructions to answer only from that data and to say so when data is missing. It cannot run SQL and never sees credentials.
- **Hardening.** Helmet, CORS restricted to `CLIENT_URL`, a 100 kB body limit, global and per-user AI rate limits, centralised error handling with safe messages, and access logs that omit bodies, query strings and tokens.

---

## 3. Folder structure

```
.
├── client/                         React frontend (Vite)
│   ├── src/
│   │   ├── components/
│   │   │   ├── common/             Sidebar, Navbar, Modal, DashboardCard, DateRangeFilter,
│   │   │   │                       SearchBar, Pagination, CategoryBadge, LoadingSkeleton, States…
│   │   │   ├── transactions/       TransactionTable, TransactionForm, TransactionModal, filters, details
│   │   │   ├── budgets/            BudgetCard, BudgetProgressBar, BudgetFormModal
│   │   │   ├── categories/         CategoryFormModal, DeleteCategoryDialog
│   │   │   ├── analytics/          IncomeExpenseChart, CategoryPieChart, SpendingTrendChart
│   │   │   ├── dashboard/          RecentTransactions, BudgetOverview
│   │   │   └── ai/                 AIChatInterface, AISummary, AIRecommendations
│   │   ├── context/                AuthContext (session + profile), DateRangeContext (shared filter)
│   │   ├── hooks/                  useAuth/useCurrency/useDateRange, useAsync, useCategories, useDebounce
│   │   ├── layouts/                AppLayout, AuthLayout
│   │   ├── pages/                  Login, Register, ForgotPassword, ResetPassword, Dashboard,
│   │   │                           Transactions, Budgets, Analytics, Categories, AIInsights, Profile
│   │   ├── routes/                 AppRoutes, ProtectedRoute / PublicOnlyRoute
│   │   ├── services/               api.js (axios + token), supabase.js (auth), index.js (endpoints)
│   │   └── utils/                  dateRanges, format, constants, icons
│   ├── tests/                      Vitest + Testing Library
│   └── .env.example
├── server/                         Express API
│   ├── src/
│   │   ├── config/                 env validation, Supabase clients
│   │   ├── middleware/             auth, validate (Zod), rate limiters, error handler, logger
│   │   ├── validators/             Zod schemas per module
│   │   ├── routes/ controllers/    thin HTTP layer
│   │   ├── services/               business logic (+ services/ai/: Groq client, prompts, context)
│   │   ├── utils/                  dates, finance math, errors, responses
│   │   ├── app.js  server.js
│   ├── supabase/
│   │   ├── migrations/             0001 schema · 0002 RLS · 0003 SQL functions · 0004 seed
│   │   ├── seed.sql                default categories (idempotent)
│   │   └── setup.sql               all migrations bundled for one-paste setup (generated)
│   ├── scripts/bundle-migrations.js
│   ├── tests/                      API tests (supertest) + DB tests on real Postgres (PGlite)
│   └── .env.example
└── README.md
```

---

## 4. Prerequisites

- **Node.js 20+** (developed and tested on Node 26) and npm
- A free **Supabase** account: <https://supabase.com>
- A free **Groq** account (only for AI features): <https://console.groq.com>
- Git (optional: Postman or curl for API testing)

---

## 5. Quick start

```bash
# 1. Install dependencies
cd server && npm install
cd ../client && npm install

# 2. Configure environment (then fill in the values, see section 10)
cp server/.env.example server/.env
cp client/.env.example client/.env

# 3. Create the database: paste server/supabase/setup.sql into the
#    Supabase SQL Editor and click Run (see section 7)

# 4. Run (two terminals)
cd server && npm run dev        # API on http://localhost:5000/api
cd client && npm run dev        # App on http://localhost:5173
```

Open <http://localhost:5173>, create an account, and start adding transactions.

---

## 6. Supabase project setup

1. Go to <https://supabase.com/dashboard> and click **New project**. Choose a name, a database password (save it) and a region close to you.
2. When the project is ready, open **Project Settings → API** (on newer dashboards: **Project Settings → API Keys** and **Data API**):
   - **Project URL**, e.g. `https://abcdefghijklmnop.supabase.co` → `SUPABASE_URL` (server) and `VITE_SUPABASE_URL` (client). **Both must be the same URL.**
   - **anon / public key** (legacy JWT) *or* **publishable key** (`sb_publishable_…`) → `SUPABASE_ANON_KEY` (server) and `VITE_SUPABASE_ANON_KEY` (client). Use the same key in both.
   - **service_role / secret key**: *optional*. The app does not need it. If you set `SUPABASE_SERVICE_ROLE_KEY`, it stays on the server only. **Never put it in `client/.env`.**

> The anon/publishable key is safe in the browser because RLS protects every table. The service-role key bypasses RLS, which is why it never leaves the server.

---

## 7. Database schema & migrations

### Tables

| Table | Purpose | Key constraints |
| --- | --- | --- |
| `profiles` | One row per auth user: `full_name`, `email`, `currency` (default `INR`) | PK → `auth.users(id)`, auto-created by a signup trigger |
| `categories` | System defaults (`user_id` NULL, `is_default`) + custom categories | unique name per owner + type (case-insensitive); type `income`/`expense` |
| `transactions` | `amount NUMERIC(14,2) > 0`, `type`, `category_id`, `description ≤ 255`, `transaction_date DATE`, `payment_method` | FK category `ON DELETE RESTRICT`; trigger enforces category ownership + type match |
| `budgets` | `amount NUMERIC(14,2) > 0`, `month 1–12`, `year`, `category_id` (NULL = overall) | partial unique indexes: one overall budget and one per category per user/month; expense categories only |

Indexes cover `user_id`, `transaction_date`, `category_id` and budget lookup (`user_id, year, month`).

### SQL functions (called via RPC, `SECURITY INVOKER`, RLS applies)

`get_period_summary`, `get_category_breakdown`, `get_monthly_totals`, `get_daily_totals` (gap-filled series), `get_budget_summary`, and `reassign_and_delete_category` (atomic safe delete).

### RLS policies (`0002_rls_policies.sql`)

- `profiles`: select / insert / update own row only.
- `categories`: select system **or** own; insert / update / delete own non-default only.
- `transactions`, `budgets`: full CRUD on own rows; inserts/updates must reference a category the user can see.
- The `anon` role has no table privileges at all.

### How to run the migrations

**Option A: SQL Editor (simplest).** In the Supabase dashboard, open **SQL Editor → New query**, paste the full contents of [`server/supabase/setup.sql`](server/supabase/setup.sql), and click **Run**. This file bundles all four migrations in one transaction. Run it once on a fresh project.

If you change a migration, regenerate the bundle:

```bash
cd server && npm run db:bundle
```

**Option B: Supabase CLI.**

```bash
cd server
npx supabase login
npx supabase init          # creates supabase/config.toml next to the existing migrations
npx supabase link --project-ref <your-project-ref>
npx supabase db push       # applies supabase/migrations/*.sql in order
```

**Verify:** In **Table Editor**, you should see `profiles`, `categories` (18 rows), `transactions` and `budgets`, each marked *RLS enabled*. `seed.sql` re-inserts the default categories idempotently if you ever need it.

---

## 8. Supabase Auth configuration

In **Authentication → URL Configuration**:

- **Site URL:** `http://localhost:5173` (use your production URL when you deploy).
- **Redirect URLs:** add `http://localhost:5173/reset-password` and `http://localhost:5173/login`.

In **Authentication → Providers → Email**: keep Email enabled.

- **Confirm email ON** (default): new users must click the emailed link before signing in, and the app shows a "check your email" screen.
- **Confirm email OFF**: users are signed in right after registering (handy for local development).

The password-reset email links to `/reset-password`, where the user sets a new password. Supabase's built-in email service is rate-limited. For real use, configure custom SMTP under **Authentication → Emails**.

---

## 9. Groq API key & model

1. Sign in at <https://console.groq.com> and open **API Keys → Create API Key**. Copy it into `GROQ_API_KEY` in `server/.env`.
2. Choose a chat model from <https://console.groq.com/docs/models> and set `GROQ_MODEL` to its exact ID, for example `llama-3.3-70b-versatile` or `openai/gpt-oss-120b`. The model must support JSON mode (`response_format: json_object`), which current Groq chat models do.
3. Optional tuning: `AI_TEMPERATURE` (default 0.3), `AI_MAX_TOKENS` (default 1500; raise it if a reasoning model's answers get cut off), and `AI_TIMEOUT_MS` (default 30000).

**Without Groq configured**, the server still starts. AI endpoints return `503` with a clear message, the AI Insights page shows a banner, and everything else works normally. Groq errors are mapped to friendly messages: rate limit → 429, invalid key/model → 502, timeout → 504, network → 503, and empty or invalid output → 502.

---

## 10. Environment variables

### `server/.env`

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | no | `development` | `development` \| `production` \| `test` |
| `PORT` | no | `5000` | API port |
| `CLIENT_URL` | no | `http://localhost:5173` | Allowed CORS origin(s), comma-separated |
| `SUPABASE_URL` | **yes** | | Supabase project URL |
| `SUPABASE_ANON_KEY` | **yes** | | Anon (legacy) or publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | no | | Not used by request paths; server-only if set |
| `GROQ_API_KEY` | for AI | | Groq API key |
| `GROQ_MODEL` | for AI | | Groq model ID |
| `AI_TEMPERATURE` | no | `0.3` | 0–2 |
| `AI_MAX_TOKENS` | no | `1500` | Max completion tokens |
| `AI_TIMEOUT_MS` | no | `30000` | Per-request AI timeout |
| `RATE_LIMIT_WINDOW_MS` | no | `900000` | Rate-limit window (15 min) |
| `RATE_LIMIT_MAX_REQUESTS` | no | `100` | Requests per window per IP (all `/api`) |
| `AI_RATE_LIMIT_MAX_REQUESTS` | no | `20` | AI requests per window per user |

The server validates these at startup and exits with a list of problems if a required value is missing or malformed.

### `client/.env` (public values only)

| Variable | Description |
| --- | --- |
| `VITE_SUPABASE_URL` | Same project URL as the server |
| `VITE_SUPABASE_ANON_KEY` | Same anon/publishable key as the server |
| `VITE_API_BASE_URL` | API base, default `http://localhost:5000/api` |

If the Supabase values are missing, the app shows a configuration screen instead of failing silently. `.env` files are git-ignored; only the `.env.example` templates are committed.

---

## 11. Running the app

```bash
# Backend (auto-restarts on change)
cd server
npm run dev            # or: npm start

# Frontend
cd client
npm run dev            # http://localhost:5173
npm run build          # production build in client/dist
npm run preview        # serve the production build
```

Health check: `curl http://localhost:5000/api/health` returns `{ "success": true, "data": { "status": "ok", "aiEnabled": true|false } }`.

---

## 12. Testing & linting

Run **everything at once** (server lint + tests, client lint + tests, production build) with one command from the repo root:

```bash
npm run verify
```

It prints a single checklist, plus the output of anything that failed. To run one part only: `cd server && npm test` or `cd client && npm test`.

**Server: 122 tests**

- `tests/db/rls.test.js` applies the **real migrations to a real Postgres** (PGlite, Postgres compiled to WASM) with a Supabase-compatible auth shim. It verifies cross-user isolation (read, update, delete, insert-as-someone-else), that the anon role is denied, that another user's category can't be attached, category/type mismatches, duplicate budget prevention, budget spend without double counting, aggregate functions, safe category deletion, seed idempotency, and that `setup.sql` applies cleanly.
- `tests/api/*` use supertest against the Express app with a mocked Supabase client. They cover auth middleware, validation, transaction CRUD and scoping, budgets, categories, dashboard and analytics calculations, AI endpoints (disabled, plus Groq mocked: success, invalid JSON, empty output, rate limit, timeout, network, bad key or model), CORS, body limits, and error-shape safety.
- `tests/unit/*` cover date and finance maths.
- AI calls retry once automatically on invalid JSON, Groq `json_validate_failed`, empty or truncated output (tested). Network, 429 and 5xx errors are retried by the Groq SDK with backoff.

**Client: 38 tests.** These cover login and registration validation, protected and public-only routing, password-recovery redirect, transaction form validation and payload, AI suggestion accept and failure, filters, date presets, currency formatting, dashboard loading/empty/error/retry states, the date-filter refetch, the mobile navigation drawer, month selection driving all summaries, and delete-then-refresh of figures and charts.

---

## 13. API reference

Base URL: `http://localhost:5000/api`. Every endpoint except `/health` requires `Authorization: Bearer <Supabase access token>`.

**Response shape**

```json
{ "success": true, "message": "Transaction created successfully", "data": {}, "meta": { "pagination": {} } }
{ "success": false, "message": "Amount must be greater than 0", "error": "validation_failed", "details": [{ "field": "body.amount", "message": "..." }] }
```

Status codes: `200`/`201` success · `400` validation · `401` unauthenticated · `403` forbidden · `404` not found (including another user's records) · `409` conflict (duplicate, or category in use) · `413` body too large · `429` rate limited · `5xx` server or AI upstream errors.

Range endpoints take `startDate` and `endDate` (`YYYY-MM-DD`, inclusive, maximum about 10 years) and an optional `today` (the client's local date).

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/health` | Liveness + whether AI is configured (public) |
| GET | `/auth/me` | Current user's profile |
| PUT | `/auth/me` | Update `{ fullName?, currency? }` |
| GET | `/dashboard/summary?startDate&endDate` | Period income/expenses/savings/savingsRate + all-time balance |
| GET | `/dashboard/charts?startDate&endDate` | Income vs expense series (daily ≤ 62 days, else monthly) + 6-month trend |
| GET | `/dashboard/recent-transactions?limit=5` | Latest transactions (max 20) |
| GET | `/dashboard/category-breakdown?startDate&endDate` | Expense totals and share per category |
| GET | `/transactions` | List. Query: `page`, `limit` (≤100), `search`, `type`, `categoryId`, `paymentMethod`, `startDate`, `endDate`, `sortBy` (`transaction_date`\|`amount`\|`created_at`), `sortOrder` |
| GET | `/transactions/:id` | One transaction |
| POST | `/transactions` | Create `{ amount, type, categoryId, transactionDate, description?, paymentMethod? }` |
| PUT | `/transactions/:id` | Partial update |
| DELETE | `/transactions/:id` | Delete |
| GET | `/categories?type=` | System + custom categories with `transactionCount` |
| POST | `/categories` | Create `{ name, type, icon?, color? }` |
| PUT | `/categories/:id` | Update `{ name?, icon?, color? }` (custom only; type is fixed) |
| DELETE | `/categories/:id?reassignTo=<id>` | Delete custom category; `409` if in use without `reassignTo` |
| GET | `/budgets?month&year` | Budgets for a month |
| GET | `/budgets/summary?month&year` | Utilisation, status, alerts, totals (no double counting) |
| POST | `/budgets` | Create `{ amount, month, year, categoryId? }` (omit `categoryId` for overall) |
| PUT | `/budgets/:id` | Update `{ amount }` |
| DELETE | `/budgets/:id` | Delete |
| GET | `/analytics/monthly?startDate&endDate` | Calendar-month income/expenses/savings |
| GET | `/analytics/categories?startDate&endDate&type=expense` | Category breakdown |
| GET | `/analytics/trends?startDate&endDate&today` | Daily series, average daily spend, peak day, highest expense (≤ 731 days) |
| GET | `/analytics/comparison?startDate&endDate` | Current vs previous period, overall and per category |
| POST | `/ai/financial-summary` | `{ startDate?, endDate?, today? }` → `{ summary, highlights[] }` |
| POST | `/ai/recommendations` | `{ startDate?, endDate?, today? }` → `{ recommendations[{title, detail, priority}], note }` |
| POST | `/ai/chat` | `{ message, history?[≤10], startDate?, endDate?, today? }` → `{ reply }` |
| POST | `/ai/categorize-expense` | `{ description, type? }` → `{ suggestion: { categoryId, name, confidence } \| null }` |

**Getting a token for Postman or curl:** sign in through the app, then in the browser devtools console run
`JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => k.endsWith('-auth-token')))).access_token`.

```bash
curl -H "Authorization: Bearer $TOKEN" \
  "http://localhost:5000/api/dashboard/summary?startDate=2026-11-01&endDate=2026-11-30"
```

---

## 14. Calculation rules

- **Total balance** = all-time income − all-time expenses. **Savings** = period income − period expenses. **Savings rate** = savings ÷ income × 100, shown as "—" when income is 0.
- Category spending includes **expense transactions only**.
- Dates are **calendar days** (`DATE` columns). The client computes presets in the user's local timezone and sends `YYYY-MM-DD`, so nothing shifts with server time zones. Monthly reports use calendar-month boundaries.
- **Previous period:** whole calendar months map to the same number of preceding months (Nov → Oct). Other ranges map to an equal-length window just before.
- **Average daily spending** divides by the days of the range that have already happened.
- **Budgets:** the overall budget compares against *all* expenses in the month; each category budget compares against that category only. They are reported separately and never summed together. Status: < 70% on track · 70–89% approaching · 90–99% almost exhausted · ≥ 100% exceeded.
- Amounts are stored as `NUMERIC(14,2)` and rounded to 2 decimals in the API. All figures use the user's single reporting currency (default INR). Changing currency changes display only; there is no conversion.

---

## 15. Troubleshooting

| Symptom | Fix |
| --- | --- |
| Server exits with `[config] Invalid or missing environment variables` | Fill in the listed variables in `server/.env`. |
| App shows "Configuration required" | `client/.env` is missing `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`; restart `npm run dev` after editing. |
| Sign-in fails with a network error / `ERR_NAME_NOT_RESOLVED` | `VITE_SUPABASE_URL` is wrong. It must exactly match the Project URL (and the server's `SUPABASE_URL`). |
| "Cannot reach the server" toasts | The API isn't running, or `VITE_API_BASE_URL` is wrong. Check `curl http://localhost:5000/api/health`. |
| Browser console shows a CORS error | `CLIENT_URL` in `server/.env` must exactly match the app origin (scheme + host + port). |
| API returns 500 with `db:PGRST205` / "Could not find the table" | Migrations haven't been applied. Run `server/supabase/setup.sql` (section 7). |
| `401 Invalid or expired session` on every call | Client and server point to different Supabase projects, or the keys don't match the URL. |
| "Please confirm your email address first" | Click the confirmation email, or disable *Confirm email* for local development (section 8). |
| Reset link opens the app but the reset form says "invalid or expired" | Add `http://localhost:5173/reset-password` to Supabase **Redirect URLs** and request a new link. |
| AI shows "not configured" | Set `GROQ_API_KEY` and `GROQ_MODEL`, then restart the API. |
| AI returns "rejected the request" (502) | `GROQ_MODEL` isn't a model your account can use; pick one from the Groq models page. |
| AI answers get cut off / "empty response" with reasoning models | Increase `AI_MAX_TOKENS` (e.g. 3000). |
| `429 Too many requests` | Wait for the rate-limit window, or raise `RATE_LIMIT_MAX_REQUESTS` / `AI_RATE_LIMIT_MAX_REQUESTS`. |
| Can't delete a category | It's used by transactions; choose a category to move them to in the delete dialog. Default categories can't be deleted. |

---

## 16. Deploying to Vercel

The repo deploys as **two Vercel projects** from the same Git repository:

| Project | Root Directory | What Vercel runs | Config |
| --- | --- | --- | --- |
| API | `server` | The Express app as one serverless function (`api/index.js`), max 60 s per request | `server/vercel.json` |
| Web app | `client` | Vite static build (`dist/`) with SPA rewrites so deep links work | `client/vercel.json` |

### Steps

1. **Push the repo to GitHub** (the `.env` files are git-ignored and are never uploaded).
2. **Deploy the API first.** In Vercel choose *Add New → Project*, import the repo, set **Root Directory = `server`**, framework *Other*, and add the API environment variables below. Deploy, then note the URL, e.g. `https://kharchai-api.vercel.app`. Check `https://kharchai-api.vercel.app/api/health`.
3. **Deploy the web app.** *Add New → Project* again with the same repo, **Root Directory = `client`** (framework *Vite* is detected), and add the web environment variables, with `VITE_API_BASE_URL` pointing at the API from step 2. Deploy and note the URL, e.g. `https://kharchai.vercel.app`.
4. **Allow the web app in the API.** Set the API project's `CLIENT_URL` to the web URL from step 3, then redeploy the API (*Deployments → … → Redeploy*).
5. **Tell Supabase about the new URL.** In *Authentication → URL Configuration*, set **Site URL** to `https://kharchai.vercel.app` and add the redirect URLs `https://kharchai.vercel.app/login` and `https://kharchai.vercel.app/reset-password`. Optionally add `https://kharchai-*.vercel.app/**` for preview deployments.

### API project environment variables (Root Directory `server`)

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `CLIENT_URL` | `https://kharchai.vercel.app` (comma-separate more; wildcards such as `https://kharchai-*.vercel.app` allow preview deployments) |
| `SUPABASE_URL` | your Supabase project URL |
| `SUPABASE_ANON_KEY` | your Supabase anon / publishable key |
| `GROQ_API_KEY` | your Groq API key |
| `GROQ_MODEL` | e.g. `openai/gpt-oss-120b` |
| `AI_TEMPERATURE` | `0.3` |
| `AI_MAX_TOKENS` | `1500` |
| `AI_TIMEOUT_MS` | `30000` (keep under the 60 s function limit) |
| `RATE_LIMIT_WINDOW_MS` | `900000` |
| `RATE_LIMIT_MAX_REQUESTS` | `1000` |
| `AI_RATE_LIMIT_MAX_REQUESTS` | `20` |

`PORT` is not needed on Vercel. `SUPABASE_SERVICE_ROLE_KEY` is optional and unused, so leave it out.

### Web project environment variables (Root Directory `client`)

| Variable | Value |
| --- | --- |
| `VITE_SUPABASE_URL` | your Supabase project URL (same as the API) |
| `VITE_SUPABASE_ANON_KEY` | your Supabase anon / publishable key (same as the API) |
| `VITE_API_BASE_URL` | `https://kharchai-api.vercel.app/api` (your API URL + `/api`) |

`VITE_*` values are compiled into the web build, so **redeploy the web project after changing them**.

### Notes

- Rate limiting is kept in memory per serverless instance, so on Vercel it is approximate rather than global.
- Using different domains? Replace the example URLs above with yours everywhere: `CLIENT_URL`, `VITE_API_BASE_URL` and the Supabase URL configuration.
