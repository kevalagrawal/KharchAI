import { BUDGET_STATUS } from '../../utils/constants';

/** Progress bar coloured by warning level; status is also given as text. */
export default function BudgetProgressBar({ percentUsed, status, size = 'md' }) {
  const meta = BUDGET_STATUS[status] ?? BUDGET_STATUS.normal;
  const width = Math.min(100, Math.max(0, percentUsed));
  return (
    <div
      className={`w-full overflow-hidden rounded-full bg-slate-100 ${size === 'lg' ? 'h-3' : 'h-2'}`}
      role="progressbar"
      aria-valuenow={Math.round(percentUsed)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`${Math.round(percentUsed)}% used, ${meta.label}`}
    >
      <div className={`h-full rounded-full transition-[width] duration-500 ${meta.bar}`} style={{ width: `${width}%` }} />
    </div>
  );
}

export function BudgetStatusBadge({ status }) {
  const meta = BUDGET_STATUS[status] ?? BUDGET_STATUS.normal;
  const Icon = meta.icon;
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${meta.badge}`}>
      <Icon className="h-3.5 w-3.5" />
      {meta.label}
    </span>
  );
}
