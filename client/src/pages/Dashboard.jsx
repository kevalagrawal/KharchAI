import { CircleDollarSign, Plus, Sparkles, Wallet } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useOutletContext } from 'react-router-dom';
import AISummary from '../components/ai/AISummary';
import CategoryPieChart from '../components/analytics/CategoryPieChart';
import IncomeExpenseChart from '../components/analytics/IncomeExpenseChart';
import SpendingOverviewChart from '../components/analytics/SpendingOverviewChart';
import ConfirmDialog from '../components/common/ConfirmDialog';
import DateRangeFilter from '../components/common/DateRangeFilter';
import { ChartSkeleton } from '../components/common/LoadingSkeleton';
import MonthSelect from '../components/common/MonthSelect';
import { SectionCard } from '../components/common/PageHeader';
import Select from '../components/common/Select';
import { ErrorState } from '../components/common/States';
import BalanceCard from '../components/dashboard/BalanceCard';
import BudgetOverview from '../components/dashboard/BudgetOverview';
import CategoryRing from '../components/dashboard/CategoryRing';
import QuickActions from '../components/dashboard/QuickActions';
import RecentActivity from '../components/dashboard/RecentActivity';
import { ChangeBadge, FlowTile, MiniTile } from '../components/dashboard/StatTiles';
import TransactionDetails from '../components/transactions/TransactionDetails';
import TransactionModal from '../components/transactions/TransactionModal';
import { useAsync } from '../hooks/useAsync';
import { useAuth, useCurrency, useDateRange } from '../hooks/useAuth';
import { useCategories } from '../hooks/useCategories';
import { useOnDataChanged } from '../hooks/useDataChanged';
import { analyticsService, budgetService, dashboardService, transactionService } from '../services';
import { DATE_PRESETS, formatRangeLabel, monthName } from '../utils/dateRanges';
import { formatPercent } from '../utils/format';

const pad = (n) => String(n).padStart(2, '0');

export default function Dashboard() {
  const { profile, user } = useAuth();
  const { format } = useCurrency();
  const { startDate, endDate, params, preset, selectedMonth, setMonth } = useDateRange();
  const { categories, refetch: refetchCategories } = useCategories();
  const layout = useOutletContext();
  const now = new Date();
  const [overviewYear, setOverviewYear] = useState(now.getFullYear());
  const [modal, setModal] = useState({ open: false, transaction: null, defaults: undefined });
  const [viewing, setViewing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [lastAdded, setLastAdded] = useState(null);

  const budgetMonth = selectedMonth ?? { year: now.getFullYear(), month: now.getMonth() + 1 };

  // All figures come from the API (Supabase), recomputed whenever the period changes.
  const summary = useAsync(() => dashboardService.summary(params), [startDate, endDate]);
  const comparison = useAsync(() => analyticsService.comparison(params), [startDate, endDate]);
  const breakdown = useAsync(() => dashboardService.categoryBreakdown(params), [startDate, endDate]);
  const charts = useAsync(() => dashboardService.charts(params), [startDate, endDate]);
  const activity = useAsync(
    () => transactionService.list({ startDate, endDate, page: 1, limit: 5, sortBy: 'transaction_date', sortOrder: 'desc' }),
    [startDate, endDate],
  );
  const budgets = useAsync(() => budgetService.summary(budgetMonth), [budgetMonth.year, budgetMonth.month]);
  const yearly = useAsync(() => analyticsService.monthly({ startDate: `${overviewYear}-01-01`, endDate: `${overviewYear}-12-31` }), [overviewYear]);

  /** Re-pull every figure after a create / edit / delete so charts stay in sync. */
  // A transaction added from the mobile action menu refreshes everything here.
  useOnDataChanged(() => refreshAll());

  function refreshAll() {
    [summary, comparison, breakdown, charts, activity, budgets, yearly].forEach((s) => s.refetch());
    refetchCategories();
  }

  async function confirmDelete() {
    setDeleteLoading(true);
    try {
      await transactionService.remove(deleting.id);
      toast.success('Transaction deleted');
      setDeleting(null);
      setViewing(null);
      refreshAll();
    } catch (err) {
      toast.error(err.message || 'Could not delete the transaction');
    } finally {
      setDeleteLoading(false);
    }
  }

  const openAdd = (defaults) => setModal({ open: true, transaction: null, defaults });
  const openEdit = (t) => {
    setViewing(null);
    setModal({ open: true, transaction: t, defaults: undefined });
  };
  const repeat = (t) =>
    openAdd({ type: t.type, amount: t.amount, categoryId: t.categoryId, description: t.description, paymentMethod: t.paymentMethod });

  const s = summary.data;
  const cmp = comparison.data;
  const firstName = profile?.fullName?.split(' ')[0] || user?.email?.split('@')[0];
  const periodLabel = selectedMonth
    ? monthName(selectedMonth.month, selectedMonth.year)
    : (DATE_PRESETS.find((p) => p.value === preset && p.value !== 'custom')?.label ?? formatRangeLabel(startDate, endDate));
  const previousLabel = cmp ? `vs ${formatRangeLabel(cmp.previous.startDate, cmp.previous.endDate)}` : 'vs previous period';

  const currentKey = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
  const activeKey = selectedMonth ? `${selectedMonth.year}-${pad(selectedMonth.month)}` : currentKey;
  const thisMonthSpent = yearly.data?.months.find((m) => m.month === currentKey)?.expenses;
  const yearOptions = Array.from({ length: 5 }, (_, i) => now.getFullYear() - i);
  const historyHref = `/transactions?startDate=${startDate}&endDate=${endDate}`;

  return (
    <div className="space-y-5">
      {/* Welcome + period filter */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900 sm:text-[26px]">Welcome{firstName ? `, ${firstName}` : ''}!</h1>
          <p className="mt-0.5 text-sm text-slate-500">Track every rupee with real-time summaries and AI insights.</p>
          <p className="mt-3 text-sm text-slate-500">
            Showing <span className="font-semibold text-slate-800">{periodLabel}</span>
            <span className="hidden sm:inline"> · {formatRangeLabel(startDate, endDate)}</span>
          </p>
        </div>
        <DateRangeFilter />
      </div>

      {/* Quick actions: always the first thing on the page */}
      <QuickActions categories={categories} onAdd={openAdd} onAskAI={layout?.openAssistant} lastAdded={lastAdded} />

      {summary.error && (
        <div className="card">
          <ErrorState error={summary.error} title="Couldn't load your summary" onRetry={summary.refetch} />
        </div>
      )}

      {/* Row 1: balance + period card | income & expense */}
      <div className="grid gap-5 xl:grid-cols-12">
        <div className="grid gap-5 md:grid-cols-[1fr_1.35fr] xl:col-span-8">
          <div className="flex flex-col gap-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Overview</h2>
              <p className="mt-1 text-[13px] leading-relaxed text-slate-500">Your balance, spending and savings for the selected period.</p>
            </div>
            <MiniTile
              className="flex-1"
              label="Total balance"
              sub="All-time income − expenses"
              icon={CircleDollarSign}
              value={s ? format(s.balance) : ''}
              loading={summary.loading && !s}
              badge={s ? <span>Overall spending {format(s.allTimeExpenses)}</span> : null}
            />
          </div>
          <BalanceCard
            periodLabel={periodLabel}
            spent={s?.totalExpenses ?? 0}
            overall={s?.allTimeExpenses ?? 0}
            name={profile?.fullName || user?.email}
            budget={selectedMonth || preset === 'this_month' ? budgets.data?.overall : null}
            loading={summary.loading && !s}
            format={format}
          />
        </div>
        <div className="grid gap-5 sm:grid-cols-2 xl:col-span-4 xl:grid-cols-1">
          <FlowTile
            label="Total Income"
            direction="up"
            value={s ? format(s.totalIncome) : ''}
            change={cmp?.changes.income}
            caption={previousLabel}
            loading={summary.loading && !s}
          />
          <FlowTile
            label="Total Expenses"
            direction="down"
            value={s ? format(s.totalExpenses) : ''}
            change={cmp?.changes.expenses}
            caption={previousLabel}
            loading={summary.loading && !s}
          />
        </div>
      </div>

      {/* Row 2: savings | category ring | budgets (equal heights) */}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <MiniTile
          label="Net savings"
          sub={periodLabel}
          icon={Wallet}
          value={s ? format(s.savings) : ''}
          loading={summary.loading && !s}
          badge={
            s ? (
              s.savingsRate === null ? (
                <span>No income in this period</span>
              ) : (
                <>
                  <ChangeBadge value={s.savingsRate} suffix="" />
                  <span>{formatPercent(s.savingsRate)} savings rate</span>
                </>
              )
            ) : null
          }
        />
        <CategoryRing breakdown={breakdown.data} loading={breakdown.loading && !breakdown.data} format={format} />
        <SectionCard
          title="Budgets"
          description={monthName(budgetMonth.month, budgetMonth.year)}
          className="md:col-span-2 xl:col-span-1"
          bodyClassName="p-5 pt-4"
          action={
            <Link to="/budgets" className="text-xs font-semibold text-brand-700 hover:text-brand-900">
              Manage
            </Link>
          }
        >
          <BudgetOverview summary={budgets.data} loading={budgets.loading} error={budgets.error} onRetry={budgets.refetch} />
        </SectionCard>
      </div>

      {/* Row 3: recent activity | spending overview (stretched to the same height) */}
      <div className="grid gap-5 xl:grid-cols-12">
        <section className="card p-5 xl:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Recent activity</h2>
              <p className="text-xs text-slate-500">Latest transactions · {periodLabel}</p>
            </div>
            <MonthSelect className="w-44" />
          </div>
          <RecentActivity
            items={activity.data?.data}
            total={activity.data?.meta?.pagination?.total}
            loading={activity.loading}
            error={activity.error}
            onRetry={activity.refetch}
            onView={setViewing}
            onEdit={openEdit}
            onDelete={setDeleting}
            onRepeat={repeat}
            historyHref={historyHref}
            format={format}
            emptyAction={
              <button type="button" className="btn-primary" onClick={() => openAdd({ type: 'expense' })} disabled={!categories.length}>
                <Plus className="h-4 w-4" /> Add expense
              </button>
            }
          />
        </section>

        <section className="card flex flex-col p-5 xl:col-span-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-slate-900">Spending overview</h2>
            <div className="w-26">
              <Select
                aria-label="Year"
                variant="pill"
                menuWidth={120}
                value={String(overviewYear)}
                onChange={(v) => setOverviewYear(Number(v))}
                options={yearOptions.map((y) => ({ value: String(y), label: String(y) }))}
              />
            </div>
          </div>
          <div className="mt-2 flex flex-1 flex-col justify-center">
            {yearly.error ? (
              <ErrorState compact error={yearly.error} onRetry={yearly.refetch} />
            ) : yearly.loading && !yearly.data ? (
              <ChartSkeleton height={220} />
            ) : (
              <SpendingOverviewChart
                months={yearly.data.months}
                activeKey={activeKey}
                format={format}
                height={240}
                onSelect={(key) => {
                  const [y, m] = key.split('-').map(Number);
                  setMonth(y, m);
                }}
              />
            )}
          </div>
          {yearly.data && (
            <p className="tabular mt-3 flex flex-wrap justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
              {overviewYear === now.getFullYear() && (
                <span>
                  This month: <span className="font-semibold text-slate-800">{format(thisMonthSpent ?? 0)}</span>
                </span>
              )}
              <span>
                {overviewYear} total: <span className="font-semibold text-slate-800">{format(yearly.data.totals.totalExpenses)}</span>
              </span>
            </p>
          )}
        </section>
      </div>

      {/* Row 4: income vs expenses | category pie */}
      <div className="grid gap-5 xl:grid-cols-12">
        <SectionCard
          title="Income vs expenses"
          description={charts.data?.granularity === 'day' ? 'Daily totals for the selected period' : 'Monthly totals for the selected period'}
          className="xl:col-span-7"
        >
          {charts.error ? (
            <ErrorState compact error={charts.error} onRetry={charts.refetch} />
          ) : charts.loading && !charts.data ? (
            <ChartSkeleton />
          ) : (
            <IncomeExpenseChart data={charts.data.incomeExpense} granularity={charts.data.granularity} />
          )}
        </SectionCard>
        <SectionCard title="Category-wise expenses" description="Share of spending in the selected period" className="xl:col-span-5">
          {breakdown.error ? (
            <ErrorState compact error={breakdown.error} onRetry={breakdown.refetch} />
          ) : breakdown.loading && !breakdown.data ? (
            <ChartSkeleton height={220} />
          ) : (
            <CategoryPieChart categories={breakdown.data.categories} total={breakdown.data.total} />
          )}
        </SectionCard>
      </div>

      {/* Row 5: AI insights (full width) */}
      <SectionCard
        title={
          <span className="flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-brand-600" /> AI money-saving insights
          </span>
        }
        description={`Based on your actual records for ${periodLabel}`}
      >
        <AISummary period={params} />
      </SectionCard>

      <TransactionModal
        open={modal.open}
        transaction={modal.transaction}
        defaults={modal.defaults}
        categories={categories}
        onClose={() => setModal({ open: false, transaction: null, defaults: undefined })}
        onSaved={(saved) => {
          refreshAll();
          // New transactions (not edits) get a money-saving tip in the quick-actions bar.
          if (!modal.transaction && saved) setLastAdded(saved);
        }}
      />
      {viewing && <TransactionDetails transaction={viewing} onClose={() => setViewing(null)} onEdit={openEdit} onDelete={setDeleting} />}
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={deleteLoading}
        title="Delete transaction?"
        message={deleting ? `This will permanently delete "${deleting.description || deleting.category?.name}" (${format(deleting.amount)}).` : ''}
      />
    </div>
  );
}
