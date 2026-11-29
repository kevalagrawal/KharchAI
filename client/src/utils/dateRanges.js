// Date-range presets shared by Dashboard, Analytics and AI Insights so that
// every page computes "This month", "Last 3 months", etc. identically.
// Dates are calendar days in the user's local timezone, sent as YYYY-MM-DD.

const pad = (n) => String(n).padStart(2, '0');

export function toDateString(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayString(now = new Date()) {
  return toDateString(now);
}

/** Parse YYYY-MM-DD as a local date (not UTC). */
export function parseDateString(value) {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export const DATE_PRESETS = [
  { value: 'this_week', label: 'This week' },
  { value: 'this_month', label: 'This month' },
  { value: 'last_month', label: 'Last month' },
  { value: 'last_3_months', label: 'Last 3 months' },
  { value: 'this_year', label: 'This year' },
  { value: 'custom', label: 'Custom' },
];

/**
 * @returns {{startDate: string, endDate: string}} inclusive calendar range
 */
export function getPresetRange(preset, now = new Date()) {
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (preset) {
    case 'this_week': {
      // Weeks start on Monday
      const offset = (now.getDay() + 6) % 7;
      const start = new Date(y, m, now.getDate() - offset);
      const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
      return { startDate: toDateString(start), endDate: toDateString(end) };
    }
    case 'last_month':
      return { startDate: toDateString(new Date(y, m - 1, 1)), endDate: toDateString(new Date(y, m, 0)) };
    case 'last_3_months':
      return { startDate: toDateString(new Date(y, m - 2, 1)), endDate: toDateString(new Date(y, m + 1, 0)) };
    case 'this_year':
      return { startDate: `${y}-01-01`, endDate: `${y}-12-31` };
    case 'this_month':
    default:
      return { startDate: toDateString(new Date(y, m, 1)), endDate: toDateString(new Date(y, m + 1, 0)) };
  }
}

export function formatRangeLabel(startDate, endDate) {
  const s = parseDateString(startDate);
  const e = parseDateString(endDate);
  const sameYear = s.getFullYear() === e.getFullYear();
  const opts = { day: 'numeric', month: 'short' };
  const startLabel = s.toLocaleDateString(undefined, sameYear ? opts : { ...opts, year: 'numeric' });
  const endLabel = e.toLocaleDateString(undefined, { ...opts, year: 'numeric' });
  return `${startLabel} – ${endLabel}`;
}

export function monthName(month, year, style = 'long') {
  return new Date(year, month - 1, 1).toLocaleDateString(undefined, { month: style, year: 'numeric' });
}

/** Inclusive range covering one calendar month (month is 1-12). */
export function monthRange(year, month) {
  return { startDate: toDateString(new Date(year, month - 1, 1)), endDate: toDateString(new Date(year, month, 0)) };
}

/** { year, month } if [startDate, endDate] is exactly one calendar month, else null. */
export function singleMonthOf(startDate, endDate) {
  const s = parseDateString(startDate);
  const { startDate: ms, endDate: me } = monthRange(s.getFullYear(), s.getMonth() + 1);
  return ms === startDate && me === endDate ? { year: s.getFullYear(), month: s.getMonth() + 1 } : null;
}

/** The most recent `count` months, newest first, as { year, month, key, label }. */
export function recentMonths(count = 24, now = new Date()) {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    return { year, month, key: `${year}-${pad(month)}`, label: monthName(month, year) };
  });
}
