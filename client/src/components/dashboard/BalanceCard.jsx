import { LogoMark, Wordmark } from '../common/Logo';
import { Skeleton } from '../common/LoadingSkeleton';

/**
 * The hero "card": spending for the selected period, with overall
 * (all-time) spending and the user's name. Purely a summary display.
 */
export default function BalanceCard({ periodLabel, spent, overall, name, budget, loading, format }) {
  const pct = budget ? Math.min(100, (budget.spent / budget.amount) * 100) : null;
  return (
    <div className="relative flex h-full flex-col pt-5">
      {/* stacked back card */}
      <div className="absolute inset-x-4 top-0 h-16 rounded-2xl bg-brand-200/70" aria-hidden="true" />
      <div className="relative flex min-h-52 flex-1 flex-col justify-between overflow-hidden rounded-2xl bg-linear-to-br from-brand-600 via-brand-700 to-brand-900 p-5 text-white shadow-lg shadow-brand-900/20">
        <LogoMark inverted className="pointer-events-none absolute -right-6 top-4 h-44 w-44 opacity-[0.10]" />
        <div className="flex items-start justify-between">
          <Wordmark inverted className="text-base" />
          <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-brand-100">{periodLabel}</span>
        </div>

        <div>
          <p className="text-xs text-brand-100/80">Spent in this period</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-44 bg-white/20" />
          ) : (
            <p className="tabular mt-1 truncate text-[30px] font-bold leading-none tracking-tight">{format(spent)}</p>
          )}
          {pct !== null && !loading && (
            <div className="mt-3">
              <div className="h-1.5 overflow-hidden rounded-full bg-white/15">
                <div className="h-full rounded-full bg-[#9be3c4]" style={{ width: `${pct}%` }} />
              </div>
              <p className="tabular mt-1 text-[11px] text-brand-100/80">
                {Math.round((budget.spent / budget.amount) * 100)}% of {format(budget.amount)} monthly budget
              </p>
            </div>
          )}
        </div>

        <div className="flex items-end justify-between gap-3 text-xs">
          <span className="truncate font-medium text-brand-50">{name}</span>
          <span className="tabular shrink-0 text-right text-brand-100/80">
            Overall spending
            <span className="block text-sm font-semibold text-white">{loading ? '—' : format(overall)}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
