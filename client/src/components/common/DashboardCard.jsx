import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { CardSkeleton } from './LoadingSkeleton';

/**
 * KPI tile: label, headline value, optional sub-line and trend chip.
 * `trend` is a percent; `goodWhen` says whether up or down is good.
 */
export default function DashboardCard({ label, value, icon: Icon, accent = 'brand', sub, trend, goodWhen = 'up', loading }) {
  if (loading) return <CardSkeleton />;

  const accents = {
    brand: 'bg-brand-50 text-brand-600',
    income: 'bg-emerald-50 text-series-income',
    expense: 'bg-orange-50 text-series-expense',
    savings: 'bg-brand-50 text-series-savings',
  };
  const hasTrend = trend !== null && trend !== undefined;
  const isGood = hasTrend && (goodWhen === 'up' ? trend >= 0 : trend <= 0);

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        {Icon && (
          <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${accents[accent]}`}>
            <Icon className="h-[18px] w-[18px]" />
          </span>
        )}
      </div>
      <p className="tabular mt-3 truncate text-2xl font-semibold tracking-tight text-slate-900" title={typeof value === 'string' ? value : undefined}>
        {value}
      </p>
      <div className="mt-2 flex min-h-5 flex-wrap items-center gap-2 text-xs text-slate-500">
        {hasTrend && (
          <span
            className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-medium ${
              isGood ? 'bg-brand-100 text-brand-800' : 'bg-red-100 text-red-700'
            }`}
          >
            {trend >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
            {Math.abs(trend).toFixed(1)}%
          </span>
        )}
        {sub && <span>{sub}</span>}
      </div>
    </div>
  );
}
