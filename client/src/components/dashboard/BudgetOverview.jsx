import { PiggyBank } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCurrency } from '../../hooks/useAuth';
import { formatPercent } from '../../utils/format';
import BudgetProgressBar, { BudgetStatusBadge } from '../budgets/BudgetProgressBar';
import { ListSkeleton } from '../common/LoadingSkeleton';
import { EmptyState, ErrorState } from '../common/States';

/** Compact utilisation list for the current month's budgets. */
export default function BudgetOverview({ summary, loading, error, onRetry }) {
  const { format } = useCurrency();
  if (error) return <ErrorState compact error={error} onRetry={onRetry} />;
  if (loading && !summary) return <ListSkeleton rows={3} />;

  const budgets = summary ? [summary.overall, ...summary.categoryBudgets].filter(Boolean) : [];
  if (!budgets.length) {
    return (
      <EmptyState
        compact
        icon={PiggyBank}
        title="No budgets this month"
        description="Set a monthly limit to track your spending against it."
        action={
          <Link to="/budgets" className="btn-secondary">
            Set a budget
          </Link>
        }
      />
    );
  }

  // Most at-risk first
  const sorted = [...budgets].sort((a, b) => (a.categoryId ? 1 : 0) - (b.categoryId ? 1 : 0) || b.percentUsed - a.percentUsed).slice(0, 5);

  return (
    <ul className="space-y-4">
      {sorted.map((b) => (
        <li key={b.id}>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="truncate text-sm font-medium text-slate-800">
              {b.category?.name ?? 'Overall budget'}
              {b.label && <span className="font-normal text-slate-500"> · {b.label}</span>}
            </span>
            <BudgetStatusBadge status={b.status} />
          </div>
          <BudgetProgressBar percentUsed={b.percentUsed} status={b.status} />
          <p className="tabular mt-1 text-xs text-slate-500">
            {format(b.spent)} of {format(b.amount)} · {formatPercent(b.percentUsed)}
          </p>
        </li>
      ))}
    </ul>
  );
}
