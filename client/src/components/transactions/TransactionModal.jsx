import toast from 'react-hot-toast';
import { useCurrency } from '../../hooks/useAuth';
import { transactionService } from '../../services';
import Modal from '../common/Modal';
import TransactionForm from './TransactionForm';

/**
 * Creates or updates a transaction via the API.
 * `transaction` edits an existing record; `defaults` pre-fills a new one
 * (quick actions, "repeat last transaction").
 */
export default function TransactionModal({ open, onClose, transaction, defaults, categories, onSaved }) {
  const { currency } = useCurrency();
  const isEdit = Boolean(transaction);

  async function handleSubmit(payload) {
    try {
      const { data } = isEdit ? await transactionService.update(transaction.id, payload) : await transactionService.create(payload);
      toast.success(isEdit ? 'Transaction updated' : 'Transaction added');
      onSaved?.(data);
      onClose();
    } catch (err) {
      toast.error(err.message || 'Could not save the transaction');
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Edit transaction' : 'Add transaction'} description={isEdit ? undefined : 'Record an expense or income.'}>
      <TransactionForm
        key={transaction?.id ?? `new-${JSON.stringify(defaults ?? {})}`}
        transaction={transaction}
        defaults={defaults}
        categories={categories}
        currency={currency}
        onSubmit={handleSubmit}
        onCancel={onClose}
      />
    </Modal>
  );
}
