import { useDateRange } from '../../hooks/useAuth';
import { recentMonths } from '../../utils/dateRanges';
import Select from './Select';

/** Pill-style month picker bound to the shared date range. */
export default function MonthSelect({ className = '' }) {
  const { selectedMonth, setMonth } = useDateRange();
  const months = recentMonths(24);
  const value = selectedMonth ? `${selectedMonth.year}-${String(selectedMonth.month).padStart(2, '0')}` : '';

  return (
    <div className={className}>
      <Select
        aria-label="Select month"
        variant="pill"
        placeholder="Select month"
        menuWidth={200}
        value={value}
        onChange={(key) => {
          const m = months.find((x) => x.key === key);
          if (m) setMonth(m.year, m.month);
        }}
        options={months.map((m) => ({ value: m.key, label: m.label }))}
      />
    </div>
  );
}
