import { Sparkles, Wand2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { aiService } from '../../services';
import { PAYMENT_METHODS } from '../../utils/constants';
import { todayString } from '../../utils/dateRanges';
import { currencySymbol } from '../../utils/format';
import { CategoryIcon } from '../common/CategoryBadge';
import DatePicker from '../common/DatePicker';
import { Spinner } from '../common/LoadingSkeleton';
import Select from '../common/Select';
import { FieldError } from '../common/PageHeader';

export const amountRules = {
  required: 'Amount is required',
  validate: {
    number: (v) => (v !== '' && Number.isFinite(Number(v))) || 'Enter a valid number',
    positive: (v) => Number(v) > 0 || 'Amount must be greater than 0',
    decimals: (v) => /^\d+(\.\d{1,2})?$/.test(String(v).trim()) || 'Use at most 2 decimal places',
    max: (v) => Number(v) < 1e12 || 'Amount is too large',
  },
};

function toFormValues(transaction, defaults = {}) {
  if (!transaction) {
    return {
      type: defaults.type ?? 'expense',
      amount: defaults.amount !== undefined ? String(defaults.amount) : '',
      categoryId: defaults.categoryId ?? '',
      description: defaults.description ?? '',
      transactionDate: todayString(),
      paymentMethod: defaults.paymentMethod ?? 'upi',
    };
  }
  return {
    type: transaction.type,
    amount: String(transaction.amount),
    categoryId: transaction.categoryId ?? transaction.category?.id ?? '',
    description: transaction.description ?? '',
    transactionDate: transaction.transactionDate,
    paymentMethod: transaction.paymentMethod,
  };
}

/** Create/edit form with optional AI category suggestion. */
export default function TransactionForm({ transaction, defaults, categories, currency, onSubmit, onCancel }) {
  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: toFormValues(transaction, defaults) });

  const type = watch('type');
  const description = watch('description');
  const options = categories.filter((c) => c.type === type);
  const [suggestion, setSuggestion] = useState(null);
  const [aiState, setAiState] = useState({ loading: false, error: '' });

  // Switching type invalidates a category of the other type.
  useEffect(() => {
    const current = getValues('categoryId');
    if (current && !categories.some((c) => c.id === current && c.type === type)) setValue('categoryId', '');
    setSuggestion(null);
  }, [type, categories, getValues, setValue]);

  async function suggestCategory() {
    setAiState({ loading: true, error: '' });
    setSuggestion(null);
    try {
      const { suggestion: s } = await aiService.categorize({ description: description.trim(), type });
      setSuggestion(s);
      setAiState({ loading: false, error: s ? '' : 'No confident match. Pick a category manually.' });
    } catch (err) {
      setAiState({ loading: false, error: err.message || 'AI suggestion unavailable right now.' });
    }
  }

  async function submit(values) {
    await onSubmit({
      type: values.type,
      amount: Number(values.amount),
      categoryId: values.categoryId,
      description: values.description.trim(),
      transactionDate: values.transactionDate,
      paymentMethod: values.paymentMethod,
    });
  }

  const canSuggest = description?.trim().length >= 2 && !aiState.loading;

  return (
    <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1" role="radiogroup" aria-label="Transaction type">
        {[
          { value: 'expense', label: 'Expense' },
          { value: 'income', label: 'Income' },
        ].map((t) => (
          <label
            key={t.value}
            className={`cursor-pointer rounded-lg py-2 text-center text-sm font-medium transition ${
              type === t.value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <input type="radio" value={t.value} className="sr-only" {...register('type')} />
            {t.label}
          </label>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="amount" className="label">
            Amount
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">{currencySymbol(currency)}</span>
            <input
              id="amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              placeholder="0.00"
              className={`input tabular pl-9 ${errors.amount ? 'input-error' : ''}`}
              data-autofocus
              {...register('amount', amountRules)}
            />
          </div>
          <FieldError error={errors.amount} />
        </div>
        <div>
          <label htmlFor="transactionDate" className="label">
            Date
          </label>
          <Controller
            name="transactionDate"
            control={control}
            rules={{ required: 'Date is required' }}
            render={({ field }) => (
              <DatePicker
                id="transactionDate"
                ref={field.ref}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                invalid={Boolean(errors.transactionDate)}
                title="Transaction date"
              />
            )}
          />
          <FieldError error={errors.transactionDate} />
        </div>
      </div>

      <div>
        <label htmlFor="description" className="label">
          Description
        </label>
        <div className="flex gap-2">
          <input
            id="description"
            placeholder={type === 'expense' ? 'e.g. Uber ride to office' : 'e.g. November salary'}
            className={`input ${errors.description ? 'input-error' : ''}`}
            maxLength={255}
            {...register('description', { maxLength: { value: 255, message: 'Description must be 255 characters or fewer' } })}
          />
          <button
            type="button"
            className="btn-secondary shrink-0 px-3"
            onClick={suggestCategory}
            disabled={!canSuggest}
            title="Suggest a category with AI"
          >
            {aiState.loading ? <Spinner /> : <Wand2 className="h-4 w-4 text-brand-600" />}
            <span className="hidden sm:inline">Suggest</span>
          </button>
        </div>
        <FieldError error={errors.description} />
        {suggestion && (
          <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-brand-100 bg-brand-50/60 px-3 py-2 text-sm">
            <Sparkles className="h-4 w-4 text-brand-600" />
            <span className="text-slate-600">Suggested:</span>
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-900">
              <CategoryIcon icon={suggestion.icon} color={suggestion.color} size="sm" />
              {suggestion.name}
            </span>
            <span className="text-xs text-slate-400">({suggestion.confidence} confidence)</span>
            <div className="ml-auto flex gap-1">
              <button
                type="button"
                className="btn-primary px-2.5 py-1 text-xs"
                onClick={() => {
                  setValue('categoryId', suggestion.categoryId, { shouldValidate: true });
                  setSuggestion(null);
                }}
              >
                Apply
              </button>
              <button type="button" className="btn-ghost px-2.5 py-1 text-xs" onClick={() => setSuggestion(null)}>
                Dismiss
              </button>
            </div>
          </div>
        )}
        {aiState.error && <p className="mt-1.5 text-xs text-amber-700">{aiState.error}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="categoryId" className="label">
            Category
          </label>
          <Controller
            name="categoryId"
            control={control}
            rules={{ required: 'Choose a category' }}
            render={({ field }) => (
              <Select
                id="categoryId"
                ref={field.ref}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                invalid={Boolean(errors.categoryId)}
                placeholder="Select a category"
                options={options.map((c) => ({ value: c.id, label: c.name, color: c.color }))}
              />
            )}
          />
          <FieldError error={errors.categoryId} />
        </div>
        <div>
          <label htmlFor="paymentMethod" className="label">
            Payment method
          </label>
          <Controller
            name="paymentMethod"
            control={control}
            rules={{ required: true }}
            render={({ field }) => (
              <Select id="paymentMethod" ref={field.ref} value={field.value} onChange={field.onChange} onBlur={field.onBlur} options={PAYMENT_METHODS} />
            )}
          />
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <button type="button" className="btn-secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </button>
        <button type="submit" className="btn-primary" disabled={isSubmitting}>
          {isSubmitting && <Spinner />}
          {transaction ? 'Save changes' : 'Add transaction'}
        </button>
      </div>
    </form>
  );
}
