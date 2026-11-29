import { Lock, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { useState } from 'react';
import CategoryFormModal from '../components/categories/CategoryFormModal';
import DeleteCategoryDialog from '../components/categories/DeleteCategoryDialog';
import { CategoryIcon } from '../components/common/CategoryBadge';
import { ListSkeleton } from '../components/common/LoadingSkeleton';
import PageHeader, { SectionCard } from '../components/common/PageHeader';
import { EmptyState, ErrorState } from '../components/common/States';
import { useAsync } from '../hooks/useAsync';
import { useCurrency } from '../hooks/useAuth';
import { useCategories } from '../hooks/useCategories';
import { analyticsService } from '../services';
import { getPresetRange, monthName } from '../utils/dateRanges';

function CategoryList({ items, spending, format, onEdit, onDelete, showSpending }) {
  if (!items.length) return <EmptyState compact icon={Tags} title="No categories" />;
  return (
    <ul className="-my-1 divide-y divide-slate-100">
      {items.map((c) => (
        <li key={c.id} className="flex items-center gap-3 py-3">
          <CategoryIcon icon={c.icon} color={c.color} />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 truncate text-sm font-medium text-slate-900">
              {c.name}
              {c.isDefault && (
                <span className="inline-flex items-center gap-0.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-500">
                  <Lock className="h-2.5 w-2.5" /> Default
                </span>
              )}
            </p>
            <p className="text-xs text-slate-500">
              {c.transactionCount} transaction{c.transactionCount === 1 ? '' : 's'}
            </p>
          </div>
          {showSpending && (
            <span className="tabular text-right text-sm font-medium text-slate-900">
              {format(spending.get(c.id) ?? 0)}
              <span className="block text-[11px] font-normal text-slate-400">this month</span>
            </span>
          )}
          <div className="flex w-[72px] justify-end gap-0.5">
            {!c.isDefault && (
              <>
                <button type="button" className="icon-btn" onClick={() => onEdit(c)} aria-label={`Edit ${c.name}`}>
                  <Pencil className="h-4 w-4" />
                </button>
                <button type="button" className="icon-btn hover:bg-red-50 hover:text-red-600" onClick={() => onDelete(c)} aria-label={`Delete ${c.name}`}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function Categories() {
  const { format } = useCurrency();
  const { categories, byType, loading, error, refetch } = useCategories();
  const [modal, setModal] = useState({ open: false, category: null, type: 'expense' });
  const [deleting, setDeleting] = useState(null);
  const now = new Date();
  const month = getPresetRange('this_month');

  const spendingState = useAsync(() => analyticsService.categories(month, 'expense'), []);
  const spending = new Map((spendingState.data?.categories ?? []).map((c) => [c.categoryId, c.total]));

  const sections = [
    { type: 'expense', title: 'Expense categories', items: byType.expense },
    { type: 'income', title: 'Income categories', items: byType.income },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories"
        description="Default categories plus your own. Custom categories can be edited or deleted."
        actions={
          <button type="button" className="btn-primary" onClick={() => setModal({ open: true, category: null, type: 'expense' })}>
            <Plus className="h-4 w-4" /> New category
          </button>
        }
      />

      {error ? (
        <div className="card">
          <ErrorState error={error} title="Couldn't load categories" onRetry={refetch} />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {sections.map((s) => (
            <SectionCard
              key={s.type}
              title={s.title}
              description={s.type === 'expense' ? `Spending shown for ${monthName(now.getMonth() + 1, now.getFullYear())}` : undefined}
              action={
                <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => setModal({ open: true, category: null, type: s.type })}>
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              }
            >
              {loading && !categories.length ? (
                <ListSkeleton rows={6} />
              ) : (
                <CategoryList
                  items={s.items}
                  spending={spending}
                  format={format}
                  showSpending={s.type === 'expense' && !spendingState.error}
                  onEdit={(c) => setModal({ open: true, category: c, type: c.type })}
                  onDelete={setDeleting}
                />
              )}
            </SectionCard>
          ))}
        </div>
      )}

      {modal.open && (
        <CategoryFormModal
          open
          category={modal.category}
          defaultType={modal.type}
          onClose={() => setModal({ open: false, category: null, type: 'expense' })}
          onSaved={refetch}
        />
      )}
      {deleting && (
        <DeleteCategoryDialog
          category={deleting}
          categories={categories}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            refetch();
            spendingState.refetch();
          }}
        />
      )}
    </div>
  );
}
