import { CalendarDays } from 'lucide-react';
import { useState } from 'react';
import { useDateRange } from '../../hooks/useAuth';
import { DATE_PRESETS, formatRangeLabel } from '../../utils/dateRanges';
import DatePicker from './DatePicker';
import MonthSelect from './MonthSelect';
import Select from './Select';

/**
 * Rounded preset chips bound to the shared DateRangeContext. Choosing
 * "Custom" reveals a month picker and a from/to date range.
 */
export default function DateRangeFilter() {
  const { preset, startDate, endDate, setPreset, setCustomRange } = useDateRange();
  const [draft, setDraft] = useState({ startDate, endDate });
  const [customOpen, setCustomOpen] = useState(false);
  // A month picked elsewhere (recent activity, spending chart) also counts as "Custom".
  const isCustom = customOpen || preset === 'custom' || preset === 'month';
  const invalid = !draft.startDate || !draft.endDate || draft.endDate < draft.startDate;

  function choose(value) {
    if (value === 'custom') {
      setDraft({ startDate, endDate });
      setCustomOpen(true);
      return;
    }
    setCustomOpen(false);
    setPreset(value);
  }

  return (
    <div className="flex w-full min-w-0 flex-col items-stretch gap-2.5 sm:w-auto sm:items-end">
      {/* Phones: one compact dropdown instead of a scrolling chip row */}
      <div className="sm:hidden">
        <Select
          aria-label="Date range"
          variant="pill"
          value={isCustom ? 'custom' : preset}
          onChange={choose}
          options={DATE_PRESETS.map((p) => ({ value: p.value, label: p.label }))}
        />
      </div>
      <div
        className="hidden max-w-full gap-1 overflow-x-auto rounded-full border border-slate-200 bg-white p-1 shadow-sm scrollbar-none sm:flex [&::-webkit-scrollbar]:hidden"
        role="group"
        aria-label="Date range presets"
      >
        {DATE_PRESETS.map((p) => {
          const active = p.value === 'custom' ? isCustom : !isCustom && preset === p.value;
          return (
            <button
              key={p.value}
              type="button"
              onClick={() => choose(p.value)}
              aria-pressed={active}
              className={`whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${
                active ? 'bg-brand-800 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {isCustom ? (
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
          <MonthSelect className="w-full sm:w-44" />
          <span className="text-center text-xs text-slate-400">or</span>
          <form
            className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:flex sm:flex-wrap"
            onSubmit={(e) => {
              e.preventDefault();
              if (!invalid) setCustomRange(draft.startDate, draft.endDate);
            }}
          >
            <div className="min-w-0 sm:w-40">
              <DatePicker
                variant="pill"
                aria-label="Start date"
                title="Start date"
                value={draft.startDate}
                max={draft.endDate || undefined}
                onChange={(v) => setDraft((d) => ({ ...d, startDate: v }))}
              />
            </div>
            <span className="text-xs text-slate-400">to</span>
            <div className="min-w-0 sm:w-40">
              <DatePicker
                variant="pill"
                aria-label="End date"
                title="End date"
                value={draft.endDate}
                min={draft.startDate || undefined}
                onChange={(v) => setDraft((d) => ({ ...d, endDate: v }))}
              />
            </div>
            <button type="submit" className="btn-primary col-span-3 h-10 rounded-full px-5" disabled={invalid}>
              Apply
            </button>
          </form>
        </div>
      ) : (
        <p className="flex items-center gap-1.5 text-xs text-slate-500">
          <CalendarDays className="h-3.5 w-3.5" />
          {formatRangeLabel(startDate, endDate)}
        </p>
      )}
    </div>
  );
}
