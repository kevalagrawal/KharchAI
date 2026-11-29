import { Check } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { categoryService } from '../../services';
import { CATEGORY_COLORS } from '../../utils/constants';
import { CATEGORY_ICONS, ICON_NAMES } from '../../utils/icons';
import { Spinner } from '../common/LoadingSkeleton';
import Modal from '../common/Modal';
import Select from '../common/Select';
import { FieldError } from '../common/PageHeader';

export default function CategoryFormModal({ open, onClose, category, defaultType = 'expense', onSaved }) {
  const isEdit = Boolean(category);
  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    values: {
      name: category?.name ?? '',
      type: category?.type ?? defaultType,
      icon: category?.icon ?? 'tag',
      color: category?.color ?? CATEGORY_COLORS[0],
    },
  });
  const icon = watch('icon');
  const color = watch('color');

  async function onSubmit(values) {
    try {
      if (isEdit) {
        await categoryService.update(category.id, { name: values.name.trim(), icon: values.icon, color: values.color });
        toast.success('Category updated');
      } else {
        await categoryService.create({ ...values, name: values.name.trim() });
        toast.success('Category created');
      }
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err.message || 'Could not save the category');
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Edit category' : 'New category'}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="cat-name" className="label">
              Name
            </label>
            <input
              id="cat-name"
              className={`input ${errors.name ? 'input-error' : ''}`}
              maxLength={50}
              data-autofocus
              {...register('name', {
                required: 'Name is required',
                maxLength: { value: 50, message: 'Name must be 50 characters or fewer' },
                validate: (v) => v.trim().length > 0 || 'Name is required',
              })}
            />
            <FieldError error={errors.name} />
          </div>
          <div>
            <label htmlFor="cat-type" className="label">
              Type
            </label>
            <Controller
              name="type"
              control={control}
              render={({ field }) => (
                <Select
                  id="cat-type"
                  ref={field.ref}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  disabled={isEdit}
                  options={[
                    { value: 'expense', label: 'Expense' },
                    { value: 'income', label: 'Income' },
                  ]}
                />
              )}
            />
            {isEdit && <p className="mt-1 text-xs text-slate-500">Type can't be changed after creation.</p>}
          </div>
        </div>

        <fieldset>
          <legend className="label">Icon</legend>
          <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-11">
            {ICON_NAMES.map((name) => {
              const Icon = CATEGORY_ICONS[name];
              const selected = icon === name;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => setValue('icon', name)}
                  aria-label={name}
                  aria-pressed={selected}
                  className={`flex aspect-square items-center justify-center rounded-lg border transition ${
                    selected ? 'border-transparent text-white' : 'border-slate-200 text-slate-500 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                  style={selected ? { backgroundColor: color } : undefined}
                >
                  <Icon className="h-4 w-4" />
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend className="label">Color</legend>
          <div className="flex flex-wrap gap-2">
            {CATEGORY_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setValue('color', c)}
                aria-label={`Color ${c}`}
                aria-pressed={color === c}
                className="flex h-7 w-7 items-center justify-center rounded-full ring-offset-2 transition hover:scale-110"
                style={{ backgroundColor: c, boxShadow: color === c ? `0 0 0 2px #fff, 0 0 0 4px ${c}` : undefined }}
              >
                {color === c && <Check className="h-3.5 w-3.5 text-white" />}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {isSubmitting && <Spinner />}
            {isEdit ? 'Save' : 'Create category'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
