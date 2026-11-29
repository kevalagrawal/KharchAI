import { parseDateString } from './dateRanges';

const formatterCache = new Map();

function localeFor(currency) {
  return currency === 'INR' ? 'en-IN' : undefined;
}

function getFormatter(currency, options) {
  const key = `${currency}|${JSON.stringify(options)}`;
  if (!formatterCache.has(key)) {
    try {
      formatterCache.set(key, new Intl.NumberFormat(localeFor(currency), { style: 'currency', currency, ...options }));
    } catch {
      formatterCache.set(key, new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR', ...options }));
    }
  }
  return formatterCache.get(key);
}

export function formatCurrency(amount, currency = 'INR', { compact = false, signed = false } = {}) {
  const value = Number(amount) || 0;
  const options = compact
    ? { notation: 'compact', maximumFractionDigits: 1 }
    : { minimumFractionDigits: 2, maximumFractionDigits: 2 };
  const text = getFormatter(currency, options).format(Math.abs(value));
  if (value < 0) return `−${text}`;
  if (signed && value > 0) return `+${text}`;
  return text;
}

export function formatPercent(value, { signed = false, digits = 1 } = {}) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const n = Number(value);
  const text = `${Math.abs(n).toFixed(digits).replace(/\.0+$/, '')}%`;
  if (n < 0) return `−${text}`;
  if (signed && n > 0) return `+${text}`;
  return text;
}

export function formatDate(value, options = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!value) return '';
  const date = typeof value === 'string' && value.length === 10 ? parseDateString(value) : new Date(value);
  return date.toLocaleDateString(undefined, options);
}

export function formatShortDate(value) {
  return formatDate(value, { day: 'numeric', month: 'short' });
}

export function formatMonthKey(key, style = 'short') {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: style, year: '2-digit' });
}

export function formatDateTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function currencySymbol(currency = 'INR') {
  try {
    return (
      new Intl.NumberFormat(localeFor(currency), { style: 'currency', currency })
        .formatToParts(0)
        .find((p) => p.type === 'currency')?.value ?? currency
    );
  } catch {
    return currency;
  }
}
