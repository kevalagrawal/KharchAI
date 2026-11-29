import { Controller, useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { useCurrency } from '../../hooks/useAuth';
import { isOtherCategory } from '../../hooks/useCategories';
import { budgetService } from '../../services';
import { monthName } from '../../utils/dateRanges';
import { currencySymbol } from '../../utils/format';
import { Spinner } from '../common/LoadingSkeleton';
import Modal from '../common/Modal';
import { FieldError } from '../common/PageHeader';
import Select from '../common/Select';
import { amountRules } from '../transactions/TransactionForm';

const OVERALL = '__overall';

/**
 * Create (overall or per-category) or edit a monthly budget.
 * `takenCategoryIds` hides categories that already have a budget this month.
 * Choosing the generic "Other" category asks what the budget is for.
 */
export default function BudgetFormModal({ open, onClose, budget, month, year, expenseCategories, hasOverall, takenCategoryIds, onSaved }) {
  const { currency } = useCurrency();
  const isEdit = Boolean(budget);
  const available = expenseCategories.filter((c) => !takenCategoryIds.includes(c.id));
  const {
    register,
    control,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    values: {
      scope: isEdit ? (budget.categoryId ?? OVERALL) : hasOverall ? (available[0]?.id ?? '') : OVERALL,
      amount: isEdit ? String(budget.amount) : '',
      label: isEdit ? (budget.label ?? '') : '',
    },
  });

  const scope = watch('scope');
  const selectedCategory = expenseCategories.find((c) => c.id === scope) ?? (isEdit ? budget.category : null);
  const needsLabel = isOtherCategory(selectedCategory);

  async function onSubmit({ scope: chosen, amount, label }) {
    const description = needsLabel ? label.trim() : undefined;
    try {
      if (isEdit) {
        await budgetService.update(budget.id, { amount: Number(amount), ...(needsLabel && { label: description }) });
        toast.success('Budget updated');
      } else {
        await budgetService.create({
          amount: Number(amount),
          month,
          year,
          categoryId: chosen === OVERALL ? null : chosen,
          ...(needsLabel && { label: description }),
        });
        toast.success('Budget created');
      }
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err.message || 'Could not save the budget');
    }
  }

  const nothingLeft = !isEdit && hasOverall && available.length === 0;

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Edit budget' : 'New budget'} description={monthName(month, year)} size="sm">
      {nothingLeft ? (
        <p className="text-sm text-slate-600">Every expense category already has a budget this month. Edit an existing budget instead.</p>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="scope" className="label">
              Budget for
            </label>
            <Controller
              name="scope"
              control={control}
              rules={{ required: 'Choose what this budget covers' }}
              render={({ field }) => (
                <Select
                  id="scope"
                  ref={field.ref}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  disabled={isEdit}
                  invalid={Boolean(errors.scope)}
                  placeholder="Choose a category"
                  options={[
                    ...((isEdit ? !budget.categoryId : !hasOverall) ? [{ value: OVERALL, label: 'Overall (all expenses)' }] : []),
                    ...(isEdit ? expenseCategories.filter((c) => c.id === budget.categoryId) : available).map((c) => ({
                      value: c.id,
                      label: c.name,
                      color: c.color,
                    })),
                  ]}
                />
              )}
            />
            <p className="mt-1 text-xs text-slate-500">The overall budget tracks all expenses; category budgets track one category. They're measured separately.</p>
            <FieldError error={errors.scope} />
          </div>

          {needsLabel && (
            <div className="rounded-xl border border-brand-100 bg-brand-50/60 p-3">
              <label htmlFor="budget-label" className="label">
                What is this budget for?
              </label>
              <input
                id="budget-label"
                className={`input ${errors.label ? 'input-error' : ''}`}
                placeholder="e.g. Gym membership, Gifts, Pet care"
                maxLength={60}
                {...register('label', {
                  validate: (v) => (needsLabel && !v.trim() ? 'Please describe what this "Other" budget covers' : true),
                  maxLength: { value: 60, message: 'Keep it under 60 characters' },
                })}
              />
              <p className="mt-1 text-xs text-slate-500">Shown on the budget card so you know what "Other" means here.</p>
              <FieldError error={errors.label} />
            </div>
          )}

          <div>
            <label htmlFor="budget-amount" className="label">
              Monthly limit
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">{currencySymbol(currency)}</span>
              <input
                id="budget-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                className={`input tabular pl-9 ${errors.amount ? 'input-error' : ''}`}
                data-autofocus
                {...register('amount', amountRules)}
              />
            </div>
            <FieldError error={errors.amount} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={isSubmitting}>
              {isSubmitting && <Spinner />}
              {isEdit ? 'Save' : 'Create budget'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
