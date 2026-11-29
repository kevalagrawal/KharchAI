import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function Pagination({ page, totalPages, total, limit, onPageChange }) {
  if (!total) return null;
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  return (
    <nav className="flex flex-col items-center justify-between gap-3 sm:flex-row" aria-label="Pagination">
      <p className="text-sm text-slate-500">
        Showing <span className="tabular font-medium text-slate-700">{from}</span>–<span className="tabular font-medium text-slate-700">{to}</span> of{' '}
        <span className="tabular font-medium text-slate-700">{total}</span>
      </p>
      <div className="flex items-center gap-2">
        <button type="button" className="btn-secondary px-2.5 py-1.5" onClick={() => onPageChange(page - 1)} disabled={page <= 1} aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="tabular text-sm text-slate-600">
          Page {page} of {totalPages}
        </span>
        <button type="button" className="btn-secondary px-2.5 py-1.5" onClick={() => onPageChange(page + 1)} disabled={page >= totalPages} aria-label="Next page">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </nav>
  );
}
