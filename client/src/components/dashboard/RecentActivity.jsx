import { ArrowUpRight, Eye, MoreHorizontal, Pencil, Receipt, RotateCcw, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { paymentMethodLabel } from '../../utils/constants';
import { formatDate } from '../../utils/format';
import { CategoryIcon } from '../common/CategoryBadge';
import { ListSkeleton } from '../common/LoadingSkeleton';
import { EmptyState, ErrorState } from '../common/States';

function RowMenu({ onView, onEdit, onDelete }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const item = 'flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50';
  const pick = (fn) => () => {
    setOpen(false);
    fn();
  };

  return (
    <div ref={ref} className="relative">
      <button type="button" className="icon-btn" aria-label="Transaction actions" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <MoreHorizontal className="h-4 w-4" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-20 mt-1 w-36 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
          <button role="menuitem" type="button" className={`${item} text-slate-700`} onClick={pick(onView)}>
            <Eye className="h-4 w-4" /> View
          </button>
          <button role="menuitem" type="button" className={`${item} text-slate-700`} onClick={pick(onEdit)}>
            <Pencil className="h-4 w-4" /> Edit
          </button>
          <button role="menuitem" type="button" className={`${item} text-red-600 hover:bg-red-50`} onClick={pick(onDelete)}>
            <Trash2 className="h-4 w-4" /> Delete
          </button>
        </div>
      )}
    </div>
  );
}

function Amount({ t, format }) {
  return (
    <span className={`tabular font-semibold ${t.type === 'income' ? 'text-series-income' : 'text-slate-900'}`}>
      {t.type === 'income' ? '+' : '−'}
      {format(t.amount)}
    </span>
  );
}

function time(value) {
  return value ? new Date(value).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : '';
}

/** Latest transactions of the selected period, with row actions. */
export default function RecentActivity({ items, total, loading, error, onRetry, onView, onEdit, onDelete, onRepeat, historyHref, format, emptyAction }) {
  if (error) return <ErrorState compact error={error} onRetry={onRetry} />;
  if (loading && !items) return <ListSkeleton rows={4} />;
  if (!items?.length) {
    return <EmptyState compact icon={Receipt} title="No transactions in this period" description="Add an expense or pick another month." action={emptyAction} />;
  }

  return (
    <div className={loading ? 'opacity-60 transition-opacity' : ''}>
      {/* md+ table */}
      <div className="hidden md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-500">
              <th className="pb-3 font-medium">Date &amp; Time</th>
              <th className="pb-3 font-medium">Description</th>
              <th className="pb-3 font-medium">Payment</th>
              <th className="pb-3 text-right font-medium">Amount</th>
              <th className="pb-3">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {items.map((t) => (
              <tr key={t.id}>
                <td className="whitespace-nowrap py-3.5 pr-3 text-[13px] leading-tight text-slate-700">
                  {formatDate(t.transactionDate)},
                  <span className="block text-slate-500">{time(t.createdAt)}</span>
                </td>
                <td className="py-3.5 pr-3">
                  <div className="flex items-center gap-3">
                    <CategoryIcon icon={t.category?.icon} color={t.category?.color} />
                    <div className="min-w-0">
                      <p className="text-[10px] text-slate-400">
                        {t.type === 'income' ? 'Income' : 'Expense'} · {t.category?.name}
                      </p>
                      <button type="button" onClick={() => onView(t)} className="block max-w-[16rem] truncate text-left text-[13px] font-medium text-slate-900 hover:text-brand-700">
                        {t.description || t.category?.name}
                      </button>
                    </div>
                  </div>
                </td>
                <td className="py-3.5 pr-3 text-[13px] text-slate-700">{paymentMethodLabel(t.paymentMethod)}</td>
                <td className="whitespace-nowrap py-3.5 text-right text-[13px]">
                  <Amount t={t} format={format} />
                </td>
                <td className="py-3.5 pl-2 text-right">
                  <RowMenu onView={() => onView(t)} onEdit={() => onEdit(t)} onDelete={() => onDelete(t)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* mobile list */}
      <ul className="-mx-1 divide-y divide-slate-100 md:hidden">
        {items.map((t) => (
          <li key={t.id} className="flex items-center gap-3 px-1 py-3">
            <button type="button" onClick={() => onView(t)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
              <CategoryIcon icon={t.category?.icon} color={t.category?.color} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-slate-900">{t.description || t.category?.name}</span>
                <span className="block truncate text-xs text-slate-500">
                  {t.category?.name} · {formatDate(t.transactionDate, { day: 'numeric', month: 'short' })}
                </span>
              </span>
              <span className="text-sm">
                <Amount t={t} format={format} />
              </span>
            </button>
            <RowMenu onView={() => onView(t)} onEdit={() => onEdit(t)} onDelete={() => onDelete(t)} />
          </li>
        ))}
      </ul>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs">
        <button type="button" onClick={() => onRepeat(items[0])} className="inline-flex items-center gap-1.5 rounded-lg px-1 py-1 font-medium text-brand-700 hover:text-brand-900">
          <RotateCcw className="h-3.5 w-3.5" /> Repeat latest transaction
        </button>
        <Link to={historyHref} className="inline-flex items-center gap-1 rounded-lg px-1 py-1 font-medium text-brand-700 hover:text-brand-900">
          View all {total ? `${total} ` : ''}transactions <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
