import { PieChart as PieIcon } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useCurrency } from '../../hooks/useAuth';
import { formatPercent } from '../../utils/format';
import { EmptyState } from '../common/States';

const MAX_SLICES = 6;

/** Folds the tail into "Other" so the donut never shows more than 7 slices. */
function foldCategories(categories, total) {
  if (categories.length <= MAX_SLICES + 1) return categories;
  const head = categories.slice(0, MAX_SLICES);
  const rest = categories.slice(MAX_SLICES);
  const restTotal = rest.reduce((s, c) => s + c.total, 0);
  return [
    ...head,
    {
      categoryId: '__other',
      name: `Other (${rest.length})`,
      color: '#94a3b8',
      total: restTotal,
      percentage: total ? (restTotal / total) * 100 : 0,
    },
  ];
}

function SliceTooltip({ active, payload, format }) {
  if (!active || !payload?.length) return null;
  const c = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-lg">
      <p className="font-medium text-slate-900">{c.name}</p>
      <p className="tabular mt-0.5 text-slate-600">
        {format(c.total)} · {formatPercent(c.percentage)}
      </p>
    </div>
  );
}

/** Donut of expense share by category, with a legend/table beside it. */
export default function CategoryPieChart({ categories = [], total = 0, height = 220 }) {
  const { format } = useCurrency();
  if (!categories.length || !total) {
    return <EmptyState compact icon={PieIcon} title="No expenses in this period" description="Category breakdown appears once you record expenses." />;
  }
  const slices = foldCategories(categories, total);

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      <div className="relative w-full max-w-[220px] shrink-0" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%" debounce={150}>
          <PieChart>
            <Pie
              data={slices}
              dataKey="total"
              nameKey="name"
              innerRadius="64%"
              outerRadius="100%"
              paddingAngle={slices.length > 1 ? 1.5 : 0}
              stroke="#fff"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {slices.map((s) => (
                <Cell key={s.categoryId} fill={s.color} />
              ))}
            </Pie>
            <Tooltip content={<SliceTooltip format={format} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs text-slate-500">Total spent</span>
          <span className="tabular text-base font-semibold text-slate-900">{format(total, { compact: total >= 1e6 })}</span>
        </div>
      </div>
      <ul className="w-full min-w-0 space-y-2.5">
        {slices.map((s) => (
          <li key={s.categoryId} className="flex items-center gap-2 text-sm">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: s.color }} aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-slate-700">{s.name}</span>
            <span className="tabular text-xs text-slate-500">{formatPercent(s.percentage)}</span>
            <span className="tabular w-24 text-right font-medium text-slate-900">{format(s.total)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
