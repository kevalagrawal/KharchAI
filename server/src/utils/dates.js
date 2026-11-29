// Calendar-date helpers. All dates are 'YYYY-MM-DD' strings handled in UTC
// arithmetic so results never shift with the server's timezone.

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateString(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const d = parseDate(value);
  return !Number.isNaN(d.getTime()) && formatDate(d) === value;
}

export function parseDate(value) {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatDate(date) {
  return date.toISOString().slice(0, 10);
}

export function addDays(value, days) {
  const d = parseDate(value);
  d.setUTCDate(d.getUTCDate() + days);
  return formatDate(d);
}

/** Inclusive number of days between two dates. */
export function daysBetweenInclusive(start, end) {
  return Math.round((parseDate(end) - parseDate(start)) / 86_400_000) + 1;
}

export function startOfMonth(year, month) {
  return formatDate(new Date(Date.UTC(year, month - 1, 1)));
}

export function endOfMonth(year, month) {
  return formatDate(new Date(Date.UTC(year, month, 0)));
}

/** Shift a (year, month) pair by n months. month is 1-12. */
export function shiftMonth(year, month, n) {
  const d = new Date(Date.UTC(year, month - 1 + n, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
}

function isFirstOfMonth(value) {
  return value.endsWith('-01');
}

function isLastOfMonth(value) {
  return addDays(value, 1).endsWith('-01');
}

/**
 * The period immediately before [start, end].
 * If the range covers whole calendar months, the previous period covers the
 * same number of whole months (e.g. Nov 1–30 → Oct 1–31). Otherwise it is a
 * window of equal length ending the day before `start`.
 */
export function getPreviousPeriod(start, end) {
  if (isFirstOfMonth(start) && isLastOfMonth(end)) {
    const s = parseDate(start);
    const e = parseDate(end);
    const months = (e.getUTCFullYear() - s.getUTCFullYear()) * 12 + (e.getUTCMonth() - s.getUTCMonth()) + 1;
    const prevStart = shiftMonth(s.getUTCFullYear(), s.getUTCMonth() + 1, -months);
    const prevEnd = shiftMonth(s.getUTCFullYear(), s.getUTCMonth() + 1, -1);
    return {
      startDate: startOfMonth(prevStart.year, prevStart.month),
      endDate: endOfMonth(prevEnd.year, prevEnd.month),
    };
  }
  const length = daysBetweenInclusive(start, end);
  return { startDate: addDays(start, -length), endDate: addDays(start, -1) };
}

/** Days of [start, end] that have already happened, given the user's today. */
export function elapsedDays(start, end, today) {
  const effectiveEnd = today && today < end ? today : end;
  if (effectiveEnd < start) return 0;
  return daysBetweenInclusive(start, effectiveEnd);
}

export function monthKey(dateLike) {
  const value = typeof dateLike === 'string' ? dateLike : formatDate(new Date(dateLike));
  return value.slice(0, 7);
}
