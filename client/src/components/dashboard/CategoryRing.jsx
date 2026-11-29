import { PieChart } from 'lucide-react';
import { formatPercent } from '../../utils/format';
import { Skeleton } from '../common/LoadingSkeleton';

/** Top-3 categories with a ring showing the leading category's share. */
export default function CategoryRing({ breakdown, loading, format }) {
  if (loading) {
    return (
      <div className="card p-5" role="status" aria-label="Loading">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="mt-4 h-20 w-full" />
      </div>
    );
  }
  const top = breakdown?.categories?.slice(0, 3) ?? [];
  const lead = top[0];
  const share = lead?.percentage ?? 0;
  const r = 34;
  const c = 2 * Math.PI * r;

  return (
    <div className="card flex flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-6">
          <p className="max-w-[6rem] text-sm font-semibold leading-snug text-slate-800">Spending by category</p>
          <div>
            <p className="text-[11px] text-slate-500">Total spent</p>
            <p className="tabular text-lg font-bold text-slate-900">{format(breakdown?.total ?? 0)}</p>
          </div>
        </div>
      </div>
      {top.length === 0 ? (
        <div className="flex flex-1 items-center gap-3 pt-4 text-sm text-slate-500">
          <PieChart className="h-5 w-5 text-slate-300" /> No expenses in this period yet.
        </div>
      ) : (
        <div className="mt-3 flex items-center justify-between gap-4">
          <ul className="min-w-0 space-y-2">
            {top.map((cat) => (
              <li key={cat.categoryId} className="flex items-center gap-2 text-xs">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: cat.color }} aria-hidden="true" />
                <span className="truncate text-slate-700">{cat.name}</span>
                <span className="tabular shrink-0 text-slate-400">({formatPercent(cat.percentage, { digits: 0 })})</span>
              </li>
            ))}
          </ul>
          <svg viewBox="0 0 84 84" className="h-[84px] w-[84px] shrink-0" role="img" aria-label={`${lead.name}: ${formatPercent(share)} of spending`}>
            <circle cx="42" cy="42" r={r} fill="none" stroke="#e5efeb" strokeWidth="8" />
            <circle
              cx="42"
              cy="42"
              r={r}
              fill="none"
              stroke="#144a3f"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={`${(share / 100) * c} ${c}`}
              transform="rotate(-90 42 42)"
            />
            <text x="42" y="40" textAnchor="middle" className="fill-slate-900 text-[13px] font-bold">
              {formatPercent(share, { digits: 0 })}
            </text>
            <text x="42" y="53" textAnchor="middle" className="fill-slate-400 text-[8px]">
              top share
            </text>
          </svg>
        </div>
      )}
    </div>
  );
}
