import { ArrowDown, ArrowUp, ArrowUpDown, Eye, Pencil, Trash2 } from 'lucide-react';
import { useCurrency } from '../../hooks/useAuth';
import { paymentMethodLabel } from '../../utils/constants';
import { formatDate } from '../../utils/format';
import CategoryBadge, { CategoryIcon } from '../common/CategoryBadge';

function SortHeader({ field, label, sort, onSort, align = 'left' }) {
  const active = sort.sortBy === field;
  const Icon = !active ? ArrowUpDown : sort.sortOrder === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th scope="col" className={`px-4 py-3 font-medium ${align === 'right' ? 'text-right' : 'text-left'}`} aria-sort={active ? (sort.sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button
        type="button"
        onClick={() => onSort(field)}
        className={`inline-flex items-center gap-1 hover:text-slate-900 ${active ? 'text-slate-900' : ''}`}
      >
        {label}
        <Icon className="h-3.5 w-3.5" />
      </button>
    </th>
  );
}

function Amount({ transaction, format }) {
  const isIncome = transaction.type === 'income';
  return (
    <span className={`tabular font-semibold ${isIncome ? 'text-series-income' : 'text-slate-900'}`}>
      {isIncome ? '+' : '−'}
      {format(transaction.amount)}
    </span>
  );
}

/** Desktop table + mobile card list for transactions. */
export default function TransactionTable({ items, sort, onSort, onView, onEdit, onDelete }) {
  const { format } = useCurrency();

  return (
    <>
      {/* Desktop / tablet */}
      <div className="hidden overflow-x-auto md:block">
        <table className="min-w-full text-sm">
          <thead className="border-b border-slate-200 bg-slate-50/60 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <SortHeader field="transaction_date" label="Date" sort={sort} onSort={onSort} />
              <th scope="col" className="px-4 py-3 text-left font-medium">
                Description
              </th>
              <th scope="col" className="px-4 py-3 text-left font-medium">
                Category
              </th>
              <th scope="col" className="px-4 py-3 text-left font-medium">
                Payment
              </th>
              <SortHeader field="amount" label="Amount" sort={sort} onSort={onSort} align="right" />
              <th scope="col" className="px-4 py-3">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((t) => (
              <tr key={t.id} className="group transition-colors hover:bg-slate-50/70">
                <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDate(t.transactionDate)}</td>
                <td className="max-w-xs px-4 py-3">
                  <button type="button" onClick={() => onView(t)} className="block max-w-full truncate text-left font-medium text-slate-900 hover:text-brand-700">
                    {t.description || <span className="font-normal text-slate-400">No description</span>}
                  </button>
                </td>
                <td className="px-4 py-3">
                  <CategoryBadge category={t.category} />
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-600">{paymentMethodLabel(t.paymentMethod)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  <Amount transaction={t} format={format} />
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  <div className="flex justify-end gap-0.5 opacity-70 transition group-hover:opacity-100">
                    <button type="button" className="icon-btn" onClick={() => onView(t)} aria-label="View details">
                      <Eye className="h-4 w-4" />
                    </button>
                    <button type="button" className="icon-btn" onClick={() => onEdit(t)} aria-label="Edit transaction">
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button type="button" className="icon-btn hover:bg-red-50 hover:text-red-600" onClick={() => onDelete(t)} aria-label="Delete transaction">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile */}
      <ul className="divide-y divide-slate-100 md:hidden">
        {items.map((t) => (
          <li key={t.id}>
            <button type="button" onClick={() => onView(t)} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-slate-50">
              <CategoryIcon icon={t.category?.icon} color={t.category?.color} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900">{t.description || t.category?.name || 'Transaction'}</p>
                <p className="truncate text-xs text-slate-500">
                  {t.category?.name} · {formatDate(t.transactionDate, { day: 'numeric', month: 'short' })}
                </p>
              </div>
              <Amount transaction={t} format={format} />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
