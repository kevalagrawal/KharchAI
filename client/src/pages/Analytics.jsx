import { CalendarClock, Crown, Flame, TrendingDown } from 'lucide-react';
import CategoryPieChart from '../components/analytics/CategoryPieChart';
import IncomeExpenseChart from '../components/analytics/IncomeExpenseChart';
import SpendingTrendChart from '../components/analytics/SpendingTrendChart';
import { CategoryIcon } from '../components/common/CategoryBadge';
import DashboardCard from '../components/common/DashboardCard';
import DateRangeFilter from '../components/common/DateRangeFilter';
import { ChartSkeleton, ListSkeleton } from '../components/common/LoadingSkeleton';
import PageHeader, { SectionCard } from '../components/common/PageHeader';
import { EmptyState, ErrorState } from '../components/common/States';
import { useAsync } from '../hooks/useAsync';
import { useCurrency, useDateRange } from '../hooks/useAuth';
import { analyticsService } from '../services';
import { formatRangeLabel, parseDateString } from '../utils/dateRanges';
import { formatDate, formatPercent } from '../utils/format';

const MAX_DAILY_DAYS = 731;

function Section({ state, height, children, ...props }) {
  return (
    <SectionCard {...props}>
      {state.error ? (
        <ErrorState compact error={state.error} onRetry={state.refetch} />
      ) : state.loading && !state.data ? (
        <ChartSkeleton height={height} />
      ) : (
        children(state.data)
      )}
    </SectionCard>
  );
}

export default function Analytics() {
  const { format } = useCurrency();
  const { startDate, endDate, params } = useDateRange();
  const days = Math.round((parseDateString(endDate) - parseDateString(startDate)) / 86_400_000) + 1;
  const dailyAllowed = days <= MAX_DAILY_DAYS;

  const monthly = useAsync(() => analyticsService.monthly(params), [startDate, endDate]);
  const categories = useAsync(() => analyticsService.categories(params), [startDate, endDate]);
  const trends = useAsync(() => (dailyAllowed ? analyticsService.trends(params) : Promise.resolve(null)), [startDate, endDate]);
  const comparison = useAsync(() => analyticsService.comparison(params), [startDate, endDate]);

  const t = trends.data;
  const top = categories.data?.categories?.[0];
  const cmp = comparison.data;

  return (
    <div className="space-y-6">
      <PageHeader title="Analytics" description="Understand your spending patterns over time." actions={<DateRangeFilter />} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DashboardCard
          label="Average daily spending"
          icon={CalendarClock}
          accent="expense"
          value={t ? format(t.averageDailyExpense) : dailyAllowed ? '' : '—'}
          sub={t ? `Over ${t.daysCounted} day${t.daysCounted === 1 ? '' : 's'} elapsed` : !dailyAllowed ? 'Range too long for daily stats' : ''}
          loading={trends.loading && !t && dailyAllowed}
        />
        <DashboardCard
          label="Highest expense"
          icon={Flame}
          accent="expense"
          value={t?.highestExpense ? format(t.highestExpense.amount) : t ? 'None' : dailyAllowed ? '' : '—'}
          sub={t?.highestExpense ? `${t.highestExpense.description || t.highestExpense.category?.name} · ${formatDate(t.highestExpense.transactionDate, { day: 'numeric', month: 'short' })}` : ''}
          loading={trends.loading && !t && dailyAllowed}
        />
        <DashboardCard
          label="Top spending category"
          icon={Crown}
          value={top ? top.name : categories.data ? 'None' : ''}
          sub={top ? `${format(top.total)} · ${formatPercent(top.percentage)} of spending` : ''}
          loading={categories.loading && !categories.data}
        />
        <DashboardCard
          label="Expenses vs previous period"
          icon={TrendingDown}
          accent="brand"
          value={cmp ? format(cmp.current.totalExpenses) : ''}
          trend={cmp?.changes.expenses}
          goodWhen="down"
          sub={cmp ? (cmp.changes.expenses === null ? `No expenses in ${formatRangeLabel(cmp.previous.startDate, cmp.previous.endDate)}` : `vs ${format(cmp.previous.totalExpenses)} (${formatRangeLabel(cmp.previous.startDate, cmp.previous.endDate)})`) : ''}
          loading={comparison.loading && !cmp}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section state={monthly} title="Monthly income vs expenses" description="Calendar-month totals">
          {(d) => <IncomeExpenseChart data={d.months.map((m) => ({ period: m.month, income: m.income, expenses: m.expenses }))} granularity="month" />}
        </Section>
        <Section state={categories} title="Spending by category" description="Expenses only" height={220}>
          {(d) => <CategoryPieChart categories={d.categories} total={d.total} />}
        </Section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Daily expenses" description="Total spent each day">
          {!dailyAllowed ? (
            <EmptyState compact title="Range too long for a daily chart" description={`Choose a range of ${MAX_DAILY_DAYS} days or fewer.`} />
          ) : trends.error ? (
            <ErrorState compact error={trends.error} onRetry={trends.refetch} />
          ) : trends.loading && !t ? (
            <ChartSkeleton />
          ) : (
            <SpendingTrendChart data={t?.daily ?? []} xKey="date" series={['expenses']} emptyTitle="No expenses in this period" />
          )}
        </SectionCard>
        <Section state={monthly} title="Monthly savings" description="Income minus expenses per month">
          {(d) => <SpendingTrendChart data={d.months} xKey="month" series={['savings']} zeroLine emptyTitle="No data" />}
        </Section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Top spending categories">
          {categories.error ? (
            <ErrorState compact error={categories.error} onRetry={categories.refetch} />
          ) : categories.loading && !categories.data ? (
            <ListSkeleton rows={5} />
          ) : !categories.data.categories.length ? (
            <EmptyState compact title="No expenses in this period" />
          ) : (
            <ul className="space-y-4">
              {categories.data.categories.slice(0, 6).map((c, i) => (
                <li key={c.categoryId} className="flex items-center gap-3">
                  <span className="tabular w-4 text-xs font-medium text-slate-400">{i + 1}</span>
                  <CategoryIcon icon={c.icon} color={c.color} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="truncate font-medium text-slate-800">{c.name}</span>
                      <span className="tabular font-semibold text-slate-900">{format(c.total)}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full" style={{ width: `${c.percentage}%`, backgroundColor: c.color }} />
                    </div>
                    <p className="tabular mt-1 text-xs text-slate-500">
                      {formatPercent(c.percentage)} · {c.transactionCount} transaction{c.transactionCount === 1 ? '' : 's'}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title="Comparison with previous period"
          description={cmp ? `${formatRangeLabel(cmp.current.startDate, cmp.current.endDate)} vs ${formatRangeLabel(cmp.previous.startDate, cmp.previous.endDate)}` : undefined}
          bodyClassName="p-0"
        >
          {comparison.error ? (
            <ErrorState compact error={comparison.error} onRetry={comparison.refetch} />
          ) : comparison.loading && !cmp ? (
            <div className="p-5">
              <ListSkeleton rows={4} />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-xs sm:text-sm">
                <thead className="bg-slate-50/60 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5 sm:px-5 text-left font-medium">Metric</th>
                    <th className="px-2 py-2.5 text-right sm:px-3 font-medium">Current</th>
                    <th className="px-2 py-2.5 text-right sm:px-3 font-medium">Previous</th>
                    <th className="px-3 py-2.5 sm:px-5 text-right font-medium">Change</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[
                    ['Income', cmp.current.totalIncome, cmp.previous.totalIncome, cmp.changes.income, 'up'],
                    ['Expenses', cmp.current.totalExpenses, cmp.previous.totalExpenses, cmp.changes.expenses, 'down'],
                    ['Savings', cmp.current.savings, cmp.previous.savings, cmp.changes.savings, 'up'],
                  ].map(([label, cur, prev, change, good]) => (
                    <tr key={label} className="font-medium">
                      <td className="px-3 py-2.5 sm:px-5 text-slate-900">{label}</td>
                      <td className="tabular px-2 py-2.5 text-right sm:px-3">{format(cur)}</td>
                      <td className="tabular px-2 py-2.5 text-right sm:px-3 text-slate-500">{format(prev)}</td>
                      <td className={`tabular px-3 py-2.5 sm:px-5 text-right ${change === null ? 'text-slate-400' : (good === 'up' ? change >= 0 : change <= 0) ? 'text-green-700' : 'text-red-700'}`}>
                        {formatPercent(change, { signed: true })}
                      </td>
                    </tr>
                  ))}
                  {cmp.categories.slice(0, 8).map((c) => (
                    <tr key={c.categoryId}>
                      <td className="px-3 py-2.5 sm:px-5">
                        <span className="flex items-center gap-2 text-slate-700">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} aria-hidden="true" />
                          {c.name}
                        </span>
                      </td>
                      <td className="tabular px-2 py-2.5 text-right sm:px-3">{format(c.current)}</td>
                      <td className="tabular px-2 py-2.5 text-right sm:px-3 text-slate-500">{format(c.previous)}</td>
                      <td className={`tabular px-3 py-2.5 sm:px-5 text-right ${c.change > 0 ? 'text-red-700' : c.change < 0 ? 'text-green-700' : 'text-slate-400'}`}>
                        {c.changePercent === null ? (c.current > 0 ? 'New' : '—') : formatPercent(c.changePercent, { signed: true })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!cmp.categories.length && <p className="px-5 py-4 text-sm text-slate-500">No category spending in either period.</p>}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
