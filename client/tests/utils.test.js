import { describe, expect, it } from 'vitest';
import { budgetStatus } from '../src/utils/constants';
import { getPresetRange, toDateString } from '../src/utils/dateRanges';
import { formatCurrency, formatPercent } from '../src/utils/format';

// Saturday 29 Nov 2026, local time
const NOW = new Date(2026, 10, 29, 23, 30);

describe('date range presets (local calendar days)', () => {
  it.each([
    ['this_week', '2026-11-23', '2026-11-29'],
    ['this_month', '2026-11-01', '2026-11-30'],
    ['last_month', '2026-10-01', '2026-10-31'],
    ['last_3_months', '2026-09-01', '2026-11-30'],
    ['this_year', '2026-01-01', '2026-12-31'],
  ])('%s', (preset, startDate, endDate) => {
    expect(getPresetRange(preset, NOW)).toEqual({ startDate, endDate });
  });

  it('handles January → previous December', () => {
    expect(getPresetRange('last_month', new Date(2027, 0, 15))).toEqual({ startDate: '2026-12-01', endDate: '2026-12-31' });
  });

  it('week starting Monday when today is Sunday', () => {
    expect(getPresetRange('this_week', new Date(2026, 10, 30)).startDate).toBe('2026-11-30');
    expect(getPresetRange('this_week', new Date(2026, 11, 6)).startDate).toBe('2026-11-30');
  });

  it('formats local dates without UTC shifting', () => {
    expect(toDateString(new Date(2026, 0, 1, 0, 5))).toBe('2026-01-01');
  });
});

describe('formatting', () => {
  it('formats INR with Indian grouping by default', () => {
    expect(formatCurrency(1850000)).toBe('₹18,50,000.00');
  });
  it('formats other currencies', () => {
    expect(formatCurrency(1234.5, 'USD')).toContain('1,234.50');
  });
  it('formats negatives and signs', () => {
    expect(formatCurrency(-500)).toBe('−₹500.00');
    expect(formatCurrency(500, 'INR', { signed: true })).toBe('+₹500.00');
  });
  it('formats percentages and null', () => {
    expect(formatPercent(63)).toBe('63%');
    expect(formatPercent(-11.76, { signed: true })).toBe('−11.8%');
    expect(formatPercent(null)).toBe('—');
  });
  it('budget warning levels match the server', () => {
    expect([0, 69.9, 70, 89.9, 90, 99.9, 100, 140].map(budgetStatus)).toEqual([
      'normal', 'normal', 'approaching', 'approaching', 'critical', 'critical', 'exceeded', 'exceeded',
    ]);
  });
});
