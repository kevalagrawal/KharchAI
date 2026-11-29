import { FilterX } from 'lucide-react';
import { PAYMENT_METHODS } from '../../utils/constants';
import DatePicker from '../common/DatePicker';
import SearchBar from '../common/SearchBar';
import Select from '../common/Select';

export const EMPTY_FILTERS = { search: '', type: '', categoryId: '', paymentMethod: '', startDate: '', endDate: '' };

/** Search + type/category/payment/date filters for the transactions list. */
export default function TransactionFilters({ filters, onChange, categories }) {
  const set = (key) => (value) => {
    const next = { ...filters, [key]: value };
    // A category of the other type no longer applies.
    if (key === 'type' && value && filters.categoryId) {
      const cat = categories.find((c) => c.id === filters.categoryId);
      if (cat && cat.type !== value) next.categoryId = '';
    }
    onChange(next);
  };
  const visibleCategories = filters.type ? categories.filter((c) => c.type === filters.type) : categories;
  const active = Object.entries(filters).some(([, v]) => v);
  const dateInvalid = filters.startDate && filters.endDate && filters.endDate < filters.startDate;

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <SearchBar value={filters.search} onChange={set('search')} placeholder="Search descriptions…" className="sm:col-span-2 lg:col-span-1" />
        <Select
          aria-label="Filter by type"
          value={filters.type}
          onChange={set('type')}
          options={[
            { value: '', label: 'All types' },
            { value: 'expense', label: 'Expenses' },
            { value: 'income', label: 'Income' },
          ]}
        />
        <Select
          aria-label="Filter by category"
          value={filters.categoryId}
          onChange={set('categoryId')}
          menuWidth={240}
          options={[
            { value: '', label: 'All categories' },
            ...visibleCategories.map((c) => ({ value: c.id, label: c.name, color: c.color, hint: filters.type ? undefined : c.type })),
          ]}
        />
        <Select
          aria-label="Filter by payment method"
          value={filters.paymentMethod}
          onChange={set('paymentMethod')}
          options={[{ value: '', label: 'All payment methods' }, ...PAYMENT_METHODS]}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
          <div className="sm:w-44">
            <DatePicker
              variant="pill"
              clearable
              aria-label="From date"
              title="From date"
              placeholder="From"
              value={filters.startDate}
              max={filters.endDate || undefined}
              onChange={set('startDate')}
            />
          </div>
          <div className="sm:w-44">
            <DatePicker
              variant="pill"
              clearable
              aria-label="To date"
              title="To date"
              placeholder="To"
              value={filters.endDate}
              min={filters.startDate || undefined}
              onChange={set('endDate')}
            />
          </div>
        </div>
        {active && (
          <button type="button" className="btn-ghost py-1.5 text-xs" onClick={() => onChange(EMPTY_FILTERS)}>
            <FilterX className="h-4 w-4" /> Clear filters
          </button>
        )}
        {dateInvalid && <p className="text-xs text-red-600">End date must be after start date.</p>}
      </div>
    </div>
  );
}
