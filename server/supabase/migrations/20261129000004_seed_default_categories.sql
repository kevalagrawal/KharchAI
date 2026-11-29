-- =====================================================================
-- Smart Expense Tracker — 0004 default (system) categories
-- Idempotent: safe to run more than once. Mirrors ../seed.sql.
-- =====================================================================

insert into public.categories (user_id, name, type, icon, color, is_default) values
  (null, 'Food & Dining',   'expense', 'utensils',           '#f97316', true),
  (null, 'Transportation',  'expense', 'car',                '#3b82f6', true),
  (null, 'Shopping',        'expense', 'shopping-bag',       '#ec4899', true),
  (null, 'Entertainment',   'expense', 'clapperboard',       '#a855f7', true),
  (null, 'Healthcare',      'expense', 'heart-pulse',        '#ef4444', true),
  (null, 'Education',       'expense', 'graduation-cap',     '#6366f1', true),
  (null, 'Rent & Housing',  'expense', 'home',               '#14b8a6', true),
  (null, 'Utilities',       'expense', 'zap',                '#eab308', true),
  (null, 'Travel',          'expense', 'plane',              '#0ea5e9', true),
  (null, 'Personal Care',   'expense', 'sparkles',           '#f43f5e', true),
  (null, 'Subscriptions',   'expense', 'repeat',             '#8b5cf6', true),
  (null, 'Other',           'expense', 'tag',                '#64748b', true),
  (null, 'Salary',          'income',  'briefcase',          '#10b981', true),
  (null, 'Freelancing',     'income',  'laptop',             '#06b6d4', true),
  (null, 'Business',        'income',  'building',           '#0d9488', true),
  (null, 'Investments',     'income',  'trending-up',        '#22c55e', true),
  (null, 'Gifts',           'income',  'gift',               '#d946ef', true),
  (null, 'Other Income',    'income',  'circle-dollar-sign', '#84cc16', true)
on conflict do nothing;
