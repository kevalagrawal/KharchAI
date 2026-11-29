import { useState } from 'react';
import toast from 'react-hot-toast';
import { categoryService } from '../../services';
import ConfirmDialog from '../common/ConfirmDialog';
import Select from '../common/Select';

/**
 * Deletes a custom category. If transactions use it, the user must pick a
 * category of the same type to move them to (done atomically server-side).
 */
export default function DeleteCategoryDialog({ category, categories, onClose, onDeleted }) {
  const inUse = category.transactionCount > 0;
  const targets = categories.filter((c) => c.type === category.type && c.id !== category.id);
  const [target, setTarget] = useState(targets[0]?.id ?? '');
  const [loading, setLoading] = useState(false);

  async function confirm() {
    if (inUse && !target) return;
    setLoading(true);
    try {
      const { message } = await categoryService.remove(category.id, inUse ? target : undefined);
      toast.success(message || 'Category deleted');
      onDeleted();
      onClose();
    } catch (err) {
      toast.error(err.message || 'Could not delete the category');
      setLoading(false);
    }
  }

  return (
    <ConfirmDialog
      open
      onClose={onClose}
      onConfirm={confirm}
      loading={loading}
      title={`Delete "${category.name}"?`}
      confirmLabel={inUse ? 'Move & delete' : 'Delete'}
      message={
        inUse
          ? `${category.transactionCount} transaction${category.transactionCount === 1 ? ' uses' : 's use'} this category. Choose where to move ${
              category.transactionCount === 1 ? 'it' : 'them'
            } before deleting. Any budgets for this category will also be removed.`
          : 'This category is not used by any transactions. Any budgets for it will be removed.'
      }
    >
      {inUse && (
        <div className="mt-4">
          <label htmlFor="reassign" className="label">
            Move transactions to
          </label>
          <Select id="reassign" value={target} onChange={setTarget} options={targets.map((c) => ({ value: c.id, label: c.name, color: c.color }))} />
        </div>
      )}
    </ConfirmDialog>
  );
}
