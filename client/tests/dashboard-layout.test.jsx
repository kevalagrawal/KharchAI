import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DateRangeProvider } from '../src/context/DateRangeContext';
import AppLayout from '../src/layouts/AppLayout';
import Dashboard from '../src/pages/Dashboard';
import { recentMonths } from '../src/utils/dateRanges';

const services = vi.hoisted(() => ({
  dashboardService: { summary: vi.fn(), charts: vi.fn(), categoryBreakdown: vi.fn() },
  analyticsService: { comparison: vi.fn(), monthly: vi.fn() },
  transactionService: { list: vi.fn(), remove: vi.fn() },
  budgetService: { summary: vi.fn() },
  categoryService: { list: vi.fn() },
  aiService: { summary: vi.fn() },
}));
vi.mock('../src/services', () => services);

vi.mock('../src/hooks/useAuth', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useAuth: () => ({ profile: { fullName: 'Asha Rao', currency: 'INR' }, user: { email: 'asha@example.com' }, currency: 'INR', signOut: vi.fn() }),
    useCurrency: () => ({ currency: 'INR', format: (n) => `₹${Number(n).toLocaleString('en-IN')}` }),
  };
});

const EMPTY_SUMMARY = { balance: 0, totalIncome: 0, totalExpenses: 0, savings: 0, savingsRate: null, incomeCount: 0, expenseCount: 0, allTimeExpenses: 0 };
const TXN = {
  id: 't1',
  type: 'expense',
  amount: 450,
  description: 'Uber ride',
  transactionDate: '2026-11-20',
  paymentMethod: 'upi',
  categoryId: 'c-transport',
  category: { id: 'c-transport', name: 'Transportation', icon: 'car', color: '#3b82f6' },
  createdAt: '2026-11-20T09:30:00Z',
};

function deferred() {
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  return { promise, resolve };
}

function renderDashboard() {
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <DateRangeProvider>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
          </Route>
        </Routes>
      </DateRangeProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  services.dashboardService.summary.mockResolvedValue(EMPTY_SUMMARY);
  services.dashboardService.charts.mockResolvedValue({ granularity: 'day', incomeExpense: [], monthlyTrend: [] });
  services.dashboardService.categoryBreakdown.mockResolvedValue({ total: 0, categories: [] });
  services.analyticsService.comparison.mockResolvedValue({
    current: {},
    previous: { startDate: '2026-10-01', endDate: '2026-10-31' },
    changes: { income: null, expenses: null, savings: null },
    categories: [],
  });
  services.analyticsService.monthly.mockResolvedValue({ months: [], totals: { totalExpenses: 0 } });
  services.transactionService.list.mockResolvedValue({ data: [], meta: { pagination: { total: 0 } } });
  services.budgetService.summary.mockResolvedValue({ overall: null, categoryBudgets: [], totals: {}, alerts: [] });
  services.categoryService.list.mockResolvedValue([]);
});

describe('Dashboard', () => {
  it('shows skeletons while loading, then real figures from the API', async () => {
    const summary = deferred();
    services.dashboardService.summary.mockReturnValue(summary.promise);
    services.analyticsService.comparison.mockResolvedValue({
      current: {},
      previous: { startDate: '2026-10-01', endDate: '2026-10-31' },
      changes: { income: 10, expenses: -5, savings: 20 },
      categories: [],
    });
    renderDashboard();

    expect(screen.getAllByRole('status', { name: 'Loading' }).length).toBeGreaterThan(0);

    summary.resolve({ balance: 79999.5, totalIncome: 50000, totalExpenses: 18500, savings: 31500, savingsRate: 63, incomeCount: 2, expenseCount: 30, allTimeExpenses: 120000 });
    expect(await screen.findByText('₹79,999.5')).toBeInTheDocument(); // total balance
    expect(screen.getByText('₹50,000')).toBeInTheDocument(); // income
    expect(screen.getAllByText('₹18,500').length).toBeGreaterThanOrEqual(1); // expenses (tile + card)
    expect(screen.getAllByText('₹1,20,000').length).toBeGreaterThanOrEqual(1); // overall spending
    expect(screen.getByText('63% savings rate')).toBeInTheDocument();
    expect(screen.getByText('Welcome, Asha!')).toBeInTheDocument();
    expect(screen.getByText('+10%')).toBeInTheDocument(); // income change badge

    const params = services.dashboardService.summary.mock.calls[0][0];
    expect(params.startDate).toMatch(/^\d{4}-\d{2}-01$/);
    expect(params.endDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('handles zero income and empty datasets without breaking', async () => {
    renderDashboard();
    expect(await screen.findByText('No income in this period')).toBeInTheDocument();
    expect(await screen.findByText('No income or expenses in this period')).toBeInTheDocument();
    expect(screen.getByText('No expenses in this period')).toBeInTheDocument();
    expect(screen.getByText('No budgets this month')).toBeInTheDocument();
    expect(screen.getByText('No transactions in this period')).toBeInTheDocument();
    expect(screen.getByText('No spending recorded this year')).toBeInTheDocument();
  });

  it('shows an error state with retry when the API fails', async () => {
    services.dashboardService.summary.mockRejectedValueOnce(new Error('Cannot reach the server.'));
    services.dashboardService.summary.mockResolvedValueOnce({ ...EMPTY_SUMMARY, balance: 1, totalIncome: 1, savings: 1, savingsRate: 100, incomeCount: 1 });
    const user = userEvent.setup();
    renderDashboard();
    const alert = await screen.findByText('Cannot reach the server.');
    await user.click(within(alert.closest('[role="alert"]')).getByRole('button', { name: /Try again/ }));
    expect(await screen.findByText('100% savings rate')).toBeInTheDocument();
  });

  it('selecting a month reloads summaries and expenses for that calendar month', async () => {
    const user = userEvent.setup();
    renderDashboard();
    await screen.findByText('No income in this period');
    const target = recentMonths(24)[3]; // three months ago
    const [select] = screen.getAllByRole('combobox', { name: 'Select month' });
    await user.click(select);
    await user.click(screen.getByRole('option', { name: target.label }));

    await waitFor(() => {
      const last = services.dashboardService.summary.mock.calls.at(-1)[0];
      expect(last.startDate).toBe(`${target.key}-01`);
    });
    const lastSummary = services.dashboardService.summary.mock.calls.at(-1)[0];
    const lastDay = new Date(target.year, target.month, 0).getDate();
    expect(lastSummary.endDate).toBe(`${target.key}-${String(lastDay).padStart(2, '0')}`);
    // the expense list is filtered to the same month
    expect(services.transactionService.list.mock.calls.at(-1)[0]).toMatchObject({ startDate: `${target.key}-01`, endDate: lastSummary.endDate });
    // budgets follow the selected month
    expect(services.budgetService.summary.mock.calls.at(-1)[0]).toEqual({ year: target.year, month: target.month });
    expect(screen.getAllByText(target.label).length).toBeGreaterThan(0);
  });

  it('refetches when the date preset changes', async () => {
    const user = userEvent.setup();
    renderDashboard();
    await screen.findByText('No income in this period');
    await user.click(screen.getByRole('button', { name: 'This year' }));
    const last = services.dashboardService.summary.mock.calls.at(-1)[0];
    expect(last.startDate).toMatch(/-01-01$/);
    expect(last.endDate).toMatch(/-12-31$/);
  });

  it('deleting a transaction from recent activity refreshes all figures and charts', async () => {
    services.transactionService.list.mockResolvedValue({ data: [TXN], meta: { pagination: { total: 1 } } });
    services.transactionService.remove.mockResolvedValue({});
    const user = userEvent.setup();
    renderDashboard();
    await screen.findAllByText('Uber ride');
    const summaryCalls = services.dashboardService.summary.mock.calls.length;
    const yearlyCalls = services.analyticsService.monthly.mock.calls.length;

    await user.click(screen.getAllByRole('button', { name: 'Transaction actions' })[0]);
    await user.click(screen.getByRole('menuitem', { name: /Delete/ }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(services.transactionService.remove).toHaveBeenCalledWith('t1'));
    await waitFor(() => expect(services.dashboardService.summary.mock.calls.length).toBeGreaterThan(summaryCalls));
    expect(services.analyticsService.monthly.mock.calls.length).toBeGreaterThan(yearlyCalls);
    expect(services.dashboardService.categoryBreakdown).toHaveBeenCalledTimes(2);
  });
});

describe('hover-expand sidebar', () => {
  it('expands with labels on hover and collapses when the pointer leaves (no toggle button)', async () => {
    const user = userEvent.setup();
    renderDashboard();
    const rail = screen.getByRole('complementary', { name: 'Sidebar' });
    expect(rail).toHaveAttribute('data-expanded', 'false');
    expect(screen.queryByRole('button', { name: /expand sidebar|collapse sidebar/i })).not.toBeInTheDocument();
    expect(within(rail).queryByText('Transactions')).not.toBeInTheDocument(); // icon-only

    await user.hover(rail);
    await waitFor(() => expect(rail).toHaveAttribute('data-expanded', 'true'));
    expect(within(rail).getByText('Transactions')).toBeInTheDocument();

    await user.unhover(rail);
    await waitFor(() => expect(rail).toHaveAttribute('data-expanded', 'false'));
  });
});

describe('mobile app shell', () => {
  it('has an app top bar, a bottom tab bar and a quick-action grid that can add a transaction', async () => {
    const user = userEvent.setup();
    renderDashboard();
    // Top bar shows the brand, not a page name.
    expect(screen.getByRole('banner')).toHaveTextContent('KharchAI');
    expect(screen.queryByRole('heading', { name: 'Home' })).not.toBeInTheDocument();

    const tabbar = screen.getByRole('navigation', { name: 'App navigation' });
    // Icon-only tabs (no visible text) with accessible names.
    const tabs = within(tabbar).getAllByRole('link');
    expect(tabs.map((l) => l.getAttribute('aria-label'))).toEqual(['Home', 'Activity', 'Budgets', 'Analytics']);
    expect(tabs.every((l) => l.textContent.trim() === '')).toBe(true);

    await user.click(within(tabbar).getByRole('button', { name: 'Open quick menu' }));
    const grid = screen.getByRole('dialog', { name: 'Quick actions' });
    expect(within(grid).getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Expense', 'Income', 'Budget', 'Categories', 'Ask AI', 'Insights', 'Settings', 'Sign out',
    ]);
    expect(within(tabbar).getByRole('button', { name: 'Close quick menu' })).toHaveAttribute('aria-expanded', 'true');

    await user.click(within(grid).getByRole('button', { name: 'Expense' }));
    expect(await screen.findByRole('dialog', { name: 'Add transaction' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Quick actions' })).not.toBeInTheDocument());
  });

  it('closes the quick-action grid with Escape', async () => {
    const user = userEvent.setup();
    renderDashboard();
    await user.click(screen.getByRole('button', { name: 'Open quick menu' }));
    expect(screen.getByRole('dialog', { name: 'Quick actions' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Quick actions' })).not.toBeInTheDocument());
  });
});
