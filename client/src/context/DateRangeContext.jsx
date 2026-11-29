import { useMemo, useState } from 'react';
import { getPresetRange, monthRange, singleMonthOf, todayString } from '../utils/dateRanges';
import { DateRangeContext } from './contexts';

/**
 * One shared date filter for Dashboard, Analytics and AI Insights.
 * Presets, a specific calendar month, or a custom range.
 */
export function DateRangeProvider({ children }) {
  const [preset, setPresetState] = useState('this_month');
  const [range, setRange] = useState(() => getPresetRange('this_month'));

  const value = useMemo(
    () => ({
      preset,
      startDate: range.startDate,
      endDate: range.endDate,
      /** { year, month } when the range is exactly one calendar month, else null. */
      selectedMonth: singleMonthOf(range.startDate, range.endDate),
      /** Query params for range-based API calls (includes local "today"). */
      params: { startDate: range.startDate, endDate: range.endDate, today: todayString() },
      setPreset(next) {
        setPresetState(next);
        if (next !== 'custom') setRange(getPresetRange(next));
      },
      setMonth(year, month) {
        setPresetState('month');
        setRange(monthRange(year, month));
      },
      setCustomRange(startDate, endDate) {
        setPresetState('custom');
        setRange({ startDate, endDate });
      },
    }),
    [preset, range],
  );

  return <DateRangeContext.Provider value={value}>{children}</DateRangeContext.Provider>;
}
