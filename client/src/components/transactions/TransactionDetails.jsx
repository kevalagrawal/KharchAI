import { useCurrency } from '../../hooks/useAuth';
import { paymentMethodLabel } from '../../utils/constants';
import { formatDate, formatDateTime } from '../../utils/format';
import CategoryBadge from '../common/CategoryBadge';
import Modal from '../common/Modal';

export default function TransactionDetails({ transaction, onClose, onEdit, onDelete }) {
  const { format } = useCurrency();
  if (!transaction) return null;
  const isIncome = transaction.type === 'income';

  const rows = [
    ['Type', <span className={`font-medium ${isIncome ? 'text-series-income' : 'text-series-expense'}`}>{isIncome ? 'Income' : 'Expense'}</span>],
    ['Category', <CategoryBadge category={transaction.category} />],
    ['Date', formatDate(transaction.transactionDate)],
    ['Payment method', paymentMethodLabel(transaction.paymentMethod)],
    ['Description', transaction.description || <span className="text-slate-400">—</span>],
    ['Created', formatDateTime(transaction.createdAt)],
    ['Last updated', formatDateTime(transaction.updatedAt)],
    ['Transaction ID', <code className="break-all text-xs text-slate-500">{transaction.id}</code>],
  ];

  return (
    <Modal
      open
      onClose={onClose}
      title="Transaction details"
      size="sm"
      footer={
        <>
          <button type="button" className="btn-secondary text-red-600" onClick={() => onDelete(transaction)}>
            Delete
          </button>
          <button type="button" className="btn-primary" onClick={() => onEdit(transaction)}>
            Edit
          </button>
        </>
      }
    >
      <p className={`tabular text-3xl font-semibold tracking-tight ${isIncome ? 'text-series-income' : 'text-slate-900'}`}>
        {isIncome ? '+' : '−'}
        {format(transaction.amount)}
      </p>
      <dl className="mt-5 divide-y divide-slate-100 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-start justify-between gap-4 py-2.5">
            <dt className="text-slate-500">{label}</dt>
            <dd className="text-right text-slate-900">{value}</dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}
