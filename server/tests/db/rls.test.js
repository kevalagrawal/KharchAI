// Database-level tests: run the real migrations on PGlite (real Postgres)
// and verify RLS isolation, integrity triggers and SQL aggregate functions.
import { beforeAll, describe, expect, it } from 'vitest';
import { asAnon, asUser, createTestDb, createUser } from '../helpers/pglite.js';

const ALICE = '11111111-1111-1111-1111-111111111111';
const BOB = '22222222-2222-2222-2222-222222222222';

let db;
let food; // system expense category id
let salary; // system income category id

async function systemCategory(name) {
  const { rows } = await db.query('select id from public.categories where name = $1 and user_id is null', [name]);
  return rows[0].id;
}

async function insertTxn(tx, userId, { categoryId, amount, type = 'expense', date = '2026-11-10', description = '' }) {
  const { rows } = await tx.query(
    `insert into public.transactions (user_id, category_id, amount, type, transaction_date, description)
     values ($1, $2, $3, $4, $5, $6) returning id`,
    [userId, categoryId, amount, type, date, description],
  );
  return rows[0].id;
}

beforeAll(async () => {
  db = await createTestDb();
  await createUser(db, ALICE, 'alice@example.com', 'Alice');
  await createUser(db, BOB, 'bob@example.com');
  food = await systemCategory('Food & Dining');
  salary = await systemCategory('Salary');
}, 60_000);

describe('schema & seed', () => {
  it('bundled setup.sql applies cleanly to a fresh database', async () => {
    const { readFileSync } = await import('node:fs');
    const { PGlite } = await import('@electric-sql/pglite');
    const fresh = new PGlite();
    await fresh.exec(`create schema auth;
      create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb not null default '{}');
      create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
      create role anon nologin; create role authenticated nologin;`);
    await fresh.exec(readFileSync(new URL('../../supabase/setup.sql', import.meta.url), 'utf8'));
    const { rows } = await fresh.query('select count(*)::int as n from public.categories');
    expect(rows[0].n).toBe(18);
    await fresh.close();
  }, 60_000);

  it('seeds 18 system categories (12 expense, 6 income)', async () => {
    const { rows } = await db.query(
      'select type, count(*)::int as n from public.categories where is_default group by type order by type',
    );
    expect(rows).toEqual([
      { type: 'expense', n: 12 },
      { type: 'income', n: 6 },
    ]);
  });

  it('seed is idempotent', async () => {
    const { readFileSync } = await import('node:fs');
    const seed = readFileSync(new URL('../../supabase/seed.sql', import.meta.url), 'utf8');
    await db.exec(seed);
    const { rows } = await db.query('select count(*)::int as n from public.categories where is_default');
    expect(rows[0].n).toBe(18);
  });

  it('creates a profile on signup with INR default currency', async () => {
    const { rows } = await db.query('select id, full_name, email, currency from public.profiles order by email');
    expect(rows).toEqual([
      { id: ALICE, full_name: 'Alice', email: 'alice@example.com', currency: 'INR' },
      { id: BOB, full_name: null, email: 'bob@example.com', currency: 'INR' },
    ]);
  });

  it('rejects non-positive amounts', async () => {
    await expect(
      asUser(db, ALICE, (tx) => insertTxn(tx, ALICE, { categoryId: food, amount: 0 })),
    ).rejects.toThrow(/check constraint/);
  });
});

describe('row level security', () => {
  it('isolates transactions between users', async () => {
    const id = await asUser(db, ALICE, (tx) => insertTxn(tx, ALICE, { categoryId: food, amount: 250 }));

    const bobSees = await asUser(db, BOB, (tx) => tx.query('select * from public.transactions where id = $1', [id]));
    expect(bobSees.rows).toHaveLength(0);

    const bobUpdate = await asUser(db, BOB, (tx) =>
      tx.query('update public.transactions set amount = 1 where id = $1', [id]),
    );
    expect(bobUpdate.affectedRows).toBe(0);

    const bobDelete = await asUser(db, BOB, (tx) => tx.query('delete from public.transactions where id = $1', [id]));
    expect(bobDelete.affectedRows).toBe(0);

    const aliceSees = await asUser(db, ALICE, (tx) => tx.query('select amount from public.transactions where id = $1', [id]));
    expect(aliceSees.rows[0].amount).toBe('250.00');
  });

  it('prevents inserting a transaction on behalf of another user', async () => {
    await expect(
      asUser(db, ALICE, (tx) => insertTxn(tx, BOB, { categoryId: food, amount: 10 })),
    ).rejects.toThrow(/row-level security/);
  });

  it("prevents attaching another user's category to a transaction", async () => {
    const bobCat = await asUser(db, BOB, async (tx) => {
      const { rows } = await tx.query(
        `insert into public.categories (user_id, name, type) values ($1, 'Bob Secret', 'expense') returning id`,
        [BOB],
      );
      return rows[0].id;
    });
    await expect(
      asUser(db, ALICE, (tx) => insertTxn(tx, ALICE, { categoryId: bobCat, amount: 10 })),
    ).rejects.toThrow();

    const aliceCats = await asUser(db, ALICE, (tx) => tx.query('select name from public.categories where id = $1', [bobCat]));
    expect(aliceCats.rows).toHaveLength(0);
  });

  it('rejects a category whose type does not match the transaction type', async () => {
    await expect(
      asUser(db, ALICE, (tx) => insertTxn(tx, ALICE, { categoryId: salary, amount: 10, type: 'expense' })),
    ).rejects.toThrow(/does not match/);
  });

  it('lets users read but not modify system categories', async () => {
    const visible = await asUser(db, ALICE, (tx) => tx.query('select count(*)::int as n from public.categories where is_default'));
    expect(visible.rows[0].n).toBe(18);

    const upd = await asUser(db, ALICE, (tx) => tx.query("update public.categories set name = 'Hacked' where id = $1", [food]));
    expect(upd.affectedRows).toBe(0);
    const del = await asUser(db, ALICE, (tx) => tx.query('delete from public.categories where id = $1', [food]));
    expect(del.affectedRows).toBe(0);

    await expect(
      asUser(db, ALICE, (tx) =>
        tx.query(`insert into public.categories (user_id, name, type, is_default) values (null, 'Fake', 'expense', true)`),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it('isolates profiles', async () => {
    const res = await asUser(db, BOB, (tx) => tx.query('select id from public.profiles'));
    expect(res.rows).toEqual([{ id: BOB }]);
    const upd = await asUser(db, BOB, (tx) => tx.query("update public.profiles set full_name = 'x' where id = $1", [ALICE]));
    expect(upd.affectedRows).toBe(0);
  });

  it('gives the anon role no access to user data', async () => {
    await expect(asAnon(db, (tx) => tx.query('select * from public.transactions'))).rejects.toThrow(/permission denied/);
    await expect(asAnon(db, (tx) => tx.query('select * from public.budgets'))).rejects.toThrow(/permission denied/);
  });
});

describe('budgets', () => {
  it('prevents duplicate overall and category budgets per month, allows one of each', async () => {
    await asUser(db, ALICE, async (tx) => {
      await tx.query('insert into public.budgets (user_id, category_id, amount, month, year) values ($1, null, 20000, 11, 2026)', [ALICE]);
      await tx.query('insert into public.budgets (user_id, category_id, amount, month, year) values ($1, $2, 5000, 11, 2026)', [ALICE, food]);
    });
    await expect(
      asUser(db, ALICE, (tx) =>
        tx.query('insert into public.budgets (user_id, category_id, amount, month, year) values ($1, null, 1, 11, 2026)', [ALICE]),
      ),
    ).rejects.toThrow(/duplicate key/);
    await expect(
      asUser(db, ALICE, (tx) =>
        tx.query('insert into public.budgets (user_id, category_id, amount, month, year) values ($1, $2, 1, 11, 2026)', [ALICE, food]),
      ),
    ).rejects.toThrow(/duplicate key/);
  });

  it('rejects budgets for income categories', async () => {
    await expect(
      asUser(db, ALICE, (tx) =>
        tx.query('insert into public.budgets (user_id, category_id, amount, month, year) values ($1, $2, 1, 11, 2026)', [ALICE, salary]),
      ),
    ).rejects.toThrow(/expense categories/);
  });

  it('computes spend per budget for the calendar month without double counting', async () => {
    const transport = await systemCategory('Transportation');
    await asUser(db, ALICE, async (tx) => {
      await insertTxn(tx, ALICE, { categoryId: food, amount: 1000, date: '2026-11-30' });
      await insertTxn(tx, ALICE, { categoryId: transport, amount: 300.5, date: '2026-11-01' });
      await insertTxn(tx, ALICE, { categoryId: food, amount: 999, date: '2026-12-01' }); // next month
      await insertTxn(tx, ALICE, { categoryId: food, amount: 777, date: '2026-10-31' }); // previous month
      await insertTxn(tx, ALICE, { categoryId: salary, amount: 50000, type: 'income', date: '2026-11-05' });
    });
    // Bob's spending must never leak into Alice's numbers.
    await asUser(db, BOB, (tx) => insertTxn(tx, BOB, { categoryId: food, amount: 123456, date: '2026-11-15' }));

    const { rows } = await asUser(db, ALICE, (tx) => tx.query('select * from public.get_budget_summary(11, 2026)'));
    const overall = rows.find((r) => r.category_id === null);
    const foodBudget = rows.find((r) => r.category_id === food);
    // Food in Nov: 250 (earlier test) + 1000 = 1250. Transport: 300.50. Overall = 1550.50
    expect(foodBudget.spent).toBe('1250.00');
    expect(overall.spent).toBe('1550.50');
    expect(rows).toHaveLength(2);
  });
});

describe('aggregate functions', () => {
  it('get_period_summary returns only the caller’s totals', async () => {
    const { rows } = await asUser(db, ALICE, (tx) =>
      tx.query("select * from public.get_period_summary('2026-11-01', '2026-11-30')"),
    );
    expect(rows[0].total_income).toBe('50000.00');
    expect(rows[0].total_expenses).toBe('1550.50');

    const bob = await asUser(db, BOB, (tx) => tx.query("select * from public.get_period_summary('2026-11-01', '2026-11-30')"));
    expect(bob.rows[0].total_expenses).toBe('123456.00');
    expect(bob.rows[0].total_income).toBe('0.00');
  });

  it('get_period_summary with null bounds returns all-time totals', async () => {
    const { rows } = await asUser(db, ALICE, (tx) => tx.query('select * from public.get_period_summary(null, null)'));
    expect(rows[0].total_expenses).toBe('3326.50'); // 1550.50 + 999 + 777
  });

  it('get_monthly_totals gap-fills months and respects calendar boundaries', async () => {
    const { rows } = await asUser(db, ALICE, (tx) =>
      tx.query("select * from public.get_monthly_totals('2026-09-01', '2026-12-31')"),
    );
    expect(rows.map((r) => [r.month_start.toISOString().slice(0, 10), r.total_expenses])).toEqual([
      ['2026-09-01', '0.00'],
      ['2026-10-01', '777.00'],
      ['2026-11-01', '1550.50'],
      ['2026-12-01', '999.00'],
    ]);
  });

  it('get_category_breakdown includes only expenses, sorted by total', async () => {
    const { rows } = await asUser(db, ALICE, (tx) =>
      tx.query("select name, total from public.get_category_breakdown('2026-11-01', '2026-11-30', 'expense')"),
    );
    expect(rows).toEqual([
      { name: 'Food & Dining', total: '1250.00' },
      { name: 'Transportation', total: '300.50' },
    ]);
  });

  it('get_daily_totals returns one row per day', async () => {
    const { rows } = await asUser(db, ALICE, (tx) =>
      tx.query("select * from public.get_daily_totals('2026-11-28', '2026-12-01')"),
    );
    expect(rows.map((r) => r.total_expenses)).toEqual(['0.00', '0.00', '1000.00', '999.00']);
  });
});

describe('category deletion safety', () => {
  it('blocks deleting a category that transactions reference', async () => {
    const catId = await asUser(db, ALICE, async (tx) => {
      const { rows } = await tx.query(
        `insert into public.categories (user_id, name, type) values ($1, 'Coffee', 'expense') returning id`,
        [ALICE],
      );
      await insertTxn(tx, ALICE, { categoryId: rows[0].id, amount: 120 });
      return rows[0].id;
    });
    await expect(
      asUser(db, ALICE, (tx) => tx.query('delete from public.categories where id = $1', [catId])),
    ).rejects.toThrow(/foreign key/);

    const moved = await asUser(db, ALICE, (tx) =>
      tx.query('select public.reassign_and_delete_category($1, $2) as moved', [catId, food]),
    );
    expect(Number(moved.rows[0].moved)).toBe(1);
    const left = await db.query('select count(*)::int as n from public.categories where id = $1', [catId]);
    expect(left.rows[0].n).toBe(0);
  });

  it('refuses reassignment into a category of a different type', async () => {
    const catId = await asUser(db, ALICE, async (tx) => {
      const { rows } = await tx.query(
        `insert into public.categories (user_id, name, type) values ($1, 'Snacks', 'expense') returning id`,
        [ALICE],
      );
      return rows[0].id;
    });
    await expect(
      asUser(db, ALICE, (tx) => tx.query('select public.reassign_and_delete_category($1, $2)', [catId, salary])),
    ).rejects.toThrow(/same type/);
  });

  it("refuses to reassign/delete another user's category", async () => {
    const bobCat = await asUser(db, BOB, async (tx) => {
      const { rows } = await tx.query(
        `insert into public.categories (user_id, name, type) values ($1, 'Bob Gym', 'expense') returning id`,
        [BOB],
      );
      return rows[0].id;
    });
    await expect(
      asUser(db, ALICE, (tx) => tx.query('select public.reassign_and_delete_category($1, $2)', [bobCat, food])),
    ).rejects.toThrow(/not found/);
  });
});
