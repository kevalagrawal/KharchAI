import { AlertTriangle, ChevronLeft, ChevronRight, PiggyBank, Plus } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import BudgetCard from '../components/budgets/BudgetCard';
import BudgetFormModal from '../components/budgets/BudgetFormModal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { CardSkeleton } from '../components/common/LoadingSkeleton';
import PageHeader from '../components/common/PageHeader';
import { EmptyState, ErrorState } from '../components/common/States';
import { useAsync } from '../hooks/useAsync';
import { useCurrency } from '../hooks/useAuth';
import { useCategories } from '../hooks/useCategories';
import { useOnDataChanged } from '../hooks/useDataChanged';
import { budgetService } from '../services';
import { BUDGET_STATUS } from '../utils/constants';
import { monthName } from '../utils/dateRanges';

function shift({ month, year }, n) {
  const d = new Date(year, month - 1 + n, 1);
  return { month: d.getMonth() + 1, year: d.getFullYear() };
}

export default function Budgets() {
  const { format } = useCurrency();
  const now = new Date();
  const [period, setPeriod] = useState({ month: now.getMonth() + 1, year: now.getFullYear() });
  const [modal, setModal] = useState({ open: false, budget: null });
  const [deleting, setDeleting] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const { byType } = useCategories();

  const { data, loading, error, refetch } = useAsync(() => budgetService.summary(period), [period.month, period.year]);
  useOnDataChanged(() => refetch());
  const all = data ? [data.overall, ...data.categoryBudgets].filter(Boolean) : [];

  async function confirmDelete() {
    setDeleteLoading(true);
    try {
      await budgetService.remove(deleting.id);
      toast.success('Budget deleted');
      setDeleting(null);
      refetch();
    } catch (err) {
      toast.error(err.message || 'Could not delete the budget');
    } finally {
      setDeleteLoading(false);
    }
  }

  const isCurrentMonth = period.month === now.getMonth() + 1 && period.year === now.getFullYear();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Budgets"
        description="Set monthly limits and see how much room you have left."
        actions={
          <>
            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              <button type="button" className="icon-btn" onClick={() => setPeriod((p) => shift(p, -1))} aria-label="Previous month">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-36 text-center text-sm font-medium text-slate-700">{monthName(period.month, period.year)}</span>
              <button type="button" className="icon-btn" onClick={() => setPeriod((p) => shift(p, 1))} aria-label="Next month">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            {!isCurrentMonth && (
              <button type="button" className="btn-ghost" onClick={() => setPeriod({ month: now.getMonth() + 1, year: now.getFullYear() })}>
                This month
              </button>
            )}
            <button type="button" className="btn-primary" onClick={() => setModal({ open: true, budget: null })} disabled={!data}>
              <Plus className="h-4 w-4" /> New budget
            </button>
          </>
        }
      />

      {error ? (
        <div className="card">
          <ErrorState error={error} title="Couldn't load budgets" onRetry={refetch} />
        </div>
      ) : loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      ) : all.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={PiggyBank}
            title={`No budgets for ${monthName(period.month, period.year)}`}
            description="Start with an overall monthly limit, then add category budgets for areas you want to watch."
            action={
              <button type="button" className="btn-primary" onClick={() => setModal({ open: true, budget: null })}>
                <Plus className="h-4 w-4" /> Create a budget
              </button>
            }
          />
          {data?.totals.totalSpent > 0 && (
            <p className="tabular -mt-6 pb-8 text-center text-xs text-slate-500">You've spent {format(data.totals.totalSpent)} this month so far.</p>
          )}
        </div>
      ) : (
        <div className={`space-y-6 ${loading ? 'opacity-60' : ''}`}>
          {data.alerts.length > 0 && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="alert">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <p className="font-medium">
                  {data.alerts.length} budget{data.alerts.length > 1 ? 's need' : ' needs'} attention
                </p>
                <ul className="mt-1 space-y-0.5 text-amber-800">
                  {data.alerts.map((a) => (
                    <li key={a.id}>
                      {a.name}: {Math.round(a.percentUsed)}% used ({BUDGET_STATUS[a.status].label.toLowerCase()})
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            {[
              ['Total spent this month', data.totals.totalSpent],
              ['Covered by category budgets', data.totals.categoryBudgetSpent],
              ['Spent outside category budgets', data.totals.unbudgetedSpent],
            ].map(([label, value]) => (
              <div key={label} className="card p-4">
                <p className="text-xs text-slate-500">{label}</p>
                <p className="tabular mt-1 text-lg font-semibold text-slate-900">{format(value)}</p>
              </div>
            ))}
          </div>

          {data.overall && (
            <BudgetCard featured budget={data.overall} onEdit={(b) => setModal({ open: true, budget: b })} onDelete={setDeleting} />
          )}

          {data.categoryBudgets.length > 0 && (
            <div>
              <h2 className="mb-3 text-sm font-semibold text-slate-900">Category budgets</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.categoryBudgets.map((b) => (
                  <BudgetCard key={b.id} budget={b} onEdit={(x) => setModal({ open: true, budget: x })} onDelete={setDeleting} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {modal.open && (
        <BudgetFormModal
          open
          budget={modal.budget}
          month={period.month}
          year={period.year}
          expenseCategories={byType.expense}
          hasOverall={Boolean(data?.overall)}
          takenCategoryIds={data?.categoryBudgets.map((b) => b.categoryId) ?? []}
          onClose={() => setModal({ open: false, budget: null })}
          onSaved={refetch}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={deleteLoading}
        title="Delete budget?"
        message={deleting ? `Delete the ${deleting.category ? `${deleting.category.name}${deleting.label ? ` (${deleting.label})` : ''}` : 'overall'} budget for ${monthName(period.month, period.year)}? Your transactions are not affected.` : ''}
      />
    </div>
  );
}
