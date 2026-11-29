import { ArrowLeftRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { ListSkeleton } from '../components/common/LoadingSkeleton';
import PageHeader from '../components/common/PageHeader';
import Pagination from '../components/common/Pagination';
import { EmptyState, ErrorState } from '../components/common/States';
import TransactionDetails from '../components/transactions/TransactionDetails';
import TransactionFilters, { EMPTY_FILTERS } from '../components/transactions/TransactionFilters';
import TransactionModal from '../components/transactions/TransactionModal';
import TransactionTable from '../components/transactions/TransactionTable';
import { useAsync } from '../hooks/useAsync';
import { useCurrency } from '../hooks/useAuth';
import { useCategories } from '../hooks/useCategories';
import { useOnDataChanged } from '../hooks/useDataChanged';
import { useDebounce } from '../hooks/useDebounce';
import { transactionService } from '../services';

const PAGE_SIZE = 10;

/** Deep links (dashboard "View all", navbar search) can pre-set filters. */
function filtersFromParams(searchParams) {
  const valid = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v ?? '') ? v : '');
  const type = searchParams.get('type');
  return {
    ...EMPTY_FILTERS,
    search: (searchParams.get('search') ?? '').slice(0, 100),
    startDate: valid(searchParams.get('startDate')),
    endDate: valid(searchParams.get('endDate')),
    type: type === 'income' || type === 'expense' ? type : '',
  };
}

export default function Transactions() {
  const { format } = useCurrency();
  const { categories, error: categoriesError } = useCategories();
  const [searchParams] = useSearchParams();
  const paramsKey = searchParams.toString();
  const [appliedParamsKey, setAppliedParamsKey] = useState(paramsKey);
  const [filters, setFilters] = useState(() => filtersFromParams(searchParams));
  const [page, setPage] = useState(1);

  // A new deep link while already on this page replaces the filters.
  if (paramsKey !== appliedParamsKey) {
    setAppliedParamsKey(paramsKey);
    setFilters(filtersFromParams(searchParams));
    setPage(1);
  }
  const [sort, setSort] = useState({ sortBy: 'transaction_date', sortOrder: 'desc' });
  const [modal, setModal] = useState({ open: false, transaction: null });
  const [viewing, setViewing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const search = useDebounce(filters.search.trim(), 350);
  const dateInvalid = filters.startDate && filters.endDate && filters.endDate < filters.startDate;

  const { data, loading, error, refetch } = useAsync(
    () => {
      const params = { page, limit: PAGE_SIZE, ...sort };
      if (search) params.search = search;
      for (const key of ['type', 'categoryId', 'paymentMethod']) if (filters[key]) params[key] = filters[key];
      if (!dateInvalid) {
        if (filters.startDate) params.startDate = filters.startDate;
        if (filters.endDate) params.endDate = filters.endDate;
      }
      return transactionService.list(params);
    },
    [page, sort.sortBy, sort.sortOrder, search, filters.type, filters.categoryId, filters.paymentMethod, filters.startDate, filters.endDate],
  );

  useOnDataChanged(() => refetch());

  const items = data?.data ?? [];
  const pagination = data?.meta?.pagination;
  const hasFilters = Object.values(filters).some(Boolean);

  function updateFilters(next) {
    setFilters(next);
    setPage(1);
  }

  function toggleSort(field) {
    setSort((s) => (s.sortBy === field ? { sortBy: field, sortOrder: s.sortOrder === 'asc' ? 'desc' : 'asc' } : { sortBy: field, sortOrder: 'desc' }));
    setPage(1);
  }

  async function confirmDelete() {
    setDeleteLoading(true);
    try {
      await transactionService.remove(deleting.id);
      toast.success('Transaction deleted');
      setDeleting(null);
      setViewing(null);
      // Step back if we just emptied the last page
      if (items.length === 1 && page > 1) setPage((p) => p - 1);
      else refetch();
    } catch (err) {
      toast.error(err.message || 'Could not delete the transaction');
    } finally {
      setDeleteLoading(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Transactions"
        description="Every income and expense you've recorded."
        actions={
          <button type="button" className="btn-primary" onClick={() => setModal({ open: true, transaction: null })} disabled={!categories.length}>
            <Plus className="h-4 w-4" /> Add transaction
          </button>
        }
      />

      <div className="card">
        <div className="border-b border-slate-100 p-4">
          <TransactionFilters filters={filters} onChange={updateFilters} categories={categories} />
          {categoriesError && <p className="mt-2 text-xs text-red-600">Could not load categories: {categoriesError.message}</p>}
        </div>

        {error ? (
          <ErrorState error={error} title="Couldn't load transactions" onRetry={refetch} />
        ) : loading && !data ? (
          <div className="px-4">
            <ListSkeleton rows={6} />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={ArrowLeftRight}
            title={hasFilters ? 'No transactions match your filters' : 'No transactions yet'}
            description={hasFilters ? 'Try adjusting or clearing the filters.' : 'Add your first income or expense to start tracking.'}
            action={
              hasFilters ? (
                <button type="button" className="btn-secondary" onClick={() => updateFilters(EMPTY_FILTERS)}>
                  Clear filters
                </button>
              ) : (
                <button type="button" className="btn-primary" onClick={() => setModal({ open: true, transaction: null })}>
                  <Plus className="h-4 w-4" /> Add transaction
                </button>
              )
            }
          />
        ) : (
          <div className={loading ? 'opacity-60 transition-opacity' : ''} aria-busy={loading}>
            <TransactionTable
              items={items}
              sort={sort}
              onSort={toggleSort}
              onView={setViewing}
              onEdit={(t) => {
                setViewing(null);
                setModal({ open: true, transaction: t });
              }}
              onDelete={setDeleting}
            />
          </div>
        )}

        {pagination && pagination.total > 0 && (
          <div className="border-t border-slate-100 p-4">
            <Pagination {...pagination} onPageChange={setPage} />
          </div>
        )}
      </div>

      <TransactionModal
        open={modal.open}
        transaction={modal.transaction}
        categories={categories}
        onClose={() => setModal({ open: false, transaction: null })}
        onSaved={() => refetch()}
      />

      {viewing && (
        <TransactionDetails
          transaction={viewing}
          onClose={() => setViewing(null)}
          onEdit={(t) => {
            setViewing(null);
            setModal({ open: true, transaction: t });
          }}
          onDelete={setDeleting}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={deleteLoading}
        title="Delete transaction?"
        message={
          deleting
            ? `This will permanently delete "${deleting.description || deleting.category?.name}" (${format(deleting.amount)}). This can't be undone.`
            : ''
        }
      />
    </div>
  );
}
