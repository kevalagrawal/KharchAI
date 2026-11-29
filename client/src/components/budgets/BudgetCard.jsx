import { Pencil, Target, Trash2 } from 'lucide-react';
import { useCurrency } from '../../hooks/useAuth';
import { formatPercent } from '../../utils/format';
import { CategoryIcon } from '../common/CategoryBadge';
import BudgetProgressBar, { BudgetStatusBadge } from './BudgetProgressBar';

/** One budget: amount, spent, remaining, % used, warning level. */
export default function BudgetCard({ budget, onEdit, onDelete, featured = false }) {
  const { format } = useCurrency();
  const isOverall = !budget.categoryId;
  const over = budget.remaining < 0;

  return (
    <div className={`card flex flex-col p-5 ${featured ? 'lg:p-6' : ''}`}>
      <div className="flex items-start gap-3">
        {isOverall ? (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <Target className="h-4 w-4" />
          </span>
        ) : (
          <CategoryIcon icon={budget.category?.icon} color={budget.category?.color} />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-900" title={budget.label ?? undefined}>
            {isOverall ? 'Overall monthly budget' : budget.category?.name}
            {budget.label && <span className="font-normal text-slate-500"> · {budget.label}</span>}
          </p>
          <div className="mt-1">
            <BudgetStatusBadge status={budget.status} />
          </div>
        </div>
        {(onEdit || onDelete) && (
          <div className="-mr-1 flex gap-0.5">
            {onEdit && (
              <button type="button" className="icon-btn" onClick={() => onEdit(budget)} aria-label="Edit budget">
                <Pencil className="h-4 w-4" />
              </button>
            )}
            {onDelete && (
              <button type="button" className="icon-btn hover:bg-red-50 hover:text-red-600" onClick={() => onDelete(budget)} aria-label="Delete budget">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </div>

      <div className="mt-5 flex items-baseline justify-between gap-2">
        <p className={`tabular font-semibold tracking-tight text-slate-900 ${featured ? 'text-2xl' : 'text-lg'}`}>
          {format(budget.spent)}
          <span className="ml-1 text-sm font-normal text-slate-400">of {format(budget.amount)}</span>
        </p>
        <span className="tabular text-sm font-medium text-slate-600">{formatPercent(budget.percentUsed)}</span>
      </div>
      <div className="mt-3">
        <BudgetProgressBar percentUsed={budget.percentUsed} status={budget.status} size={featured ? 'lg' : 'md'} />
      </div>
      <p className={`tabular mt-3 text-xs ${over ? 'font-medium text-status-critical' : 'text-slate-500'}`}>
        {over ? `${format(Math.abs(budget.remaining))} over budget` : `${format(budget.remaining)} remaining`}
      </p>
    </div>
  );
}
