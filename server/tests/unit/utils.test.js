import { describe, expect, it } from 'vitest';
import { addDays, daysBetweenInclusive, elapsedDays, getPreviousPeriod, isValidDateString } from '../../src/utils/dates.js';
import { budgetStatus, buildBudgetUsage, percentChange, savingsRate, summarizeTotals, toAmount } from '../../src/utils/finance.js';

describe('dates', () => {
  it('validates real calendar dates only', () => {
    expect(isValidDateString('2026-11-29')).toBe(true);
    expect(isValidDateString('2028-02-29')).toBe(true);
    expect(isValidDateString('2026-02-29')).toBe(false);
    expect(isValidDateString('2026-13-01')).toBe(false);
    expect(isValidDateString('29-11-2026')).toBe(false);
    expect(isValidDateString(20261129)).toBe(false);
  });

  it('does date arithmetic across month/year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(daysBetweenInclusive('2026-11-01', '2026-11-30')).toBe(30);
  });

  it('previous period: whole calendar months map to whole months', () => {
    expect(getPreviousPeriod('2026-11-01', '2026-11-30')).toEqual({ startDate: '2026-10-01', endDate: '2026-10-31' });
    expect(getPreviousPeriod('2026-03-01', '2026-03-31')).toEqual({ startDate: '2026-02-01', endDate: '2026-02-28' });
    expect(getPreviousPeriod('2026-01-01', '2026-01-31')).toEqual({ startDate: '2025-12-01', endDate: '2025-12-31' });
    expect(getPreviousPeriod('2026-09-01', '2026-11-30')).toEqual({ startDate: '2026-06-01', endDate: '2026-08-31' });
    expect(getPreviousPeriod('2026-01-01', '2026-12-31')).toEqual({ startDate: '2025-01-01', endDate: '2025-12-31' });
  });

  it('previous period: arbitrary ranges map to an equal-length window', () => {
    expect(getPreviousPeriod('2026-11-23', '2026-11-29')).toEqual({ startDate: '2026-11-16', endDate: '2026-11-22' });
  });

  it('elapsed days clips to today', () => {
    expect(elapsedDays('2026-11-01', '2026-11-30', '2026-11-10')).toBe(10);
    expect(elapsedDays('2026-11-01', '2026-11-30', '2026-12-05')).toBe(30);
    expect(elapsedDays('2026-11-01', '2026-11-30', '2026-10-05')).toBe(0);
    expect(elapsedDays('2026-11-01', '2026-11-30')).toBe(30);
  });
});

describe('finance', () => {
  it('converts NUMERIC strings safely', () => {
    expect(toAmount('1234.50')).toBe(1234.5);
    expect(toAmount(null)).toBe(0);
    expect(toAmount('abc')).toBe(0);
  });

  it('savings rate handles zero income', () => {
    expect(savingsRate(50000, 18500)).toBe(63);
    expect(savingsRate(0, 100)).toBeNull();
    expect(savingsRate(1000, 1500)).toBe(-50);
  });

  it('avoids floating point drift', () => {
    expect(summarizeTotals('0.30', '0.10').savings).toBe(0.2);
  });

  it('percent change handles zero baseline', () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(100, 0)).toBeNull();
  });

  it.each([
    [0, 'normal'],
    [69.99, 'normal'],
    [70, 'approaching'],
    [89.99, 'approaching'],
    [90, 'critical'],
    [99.99, 'critical'],
    [100, 'exceeded'],
    [150, 'exceeded'],
  ])('budget status at %s%% is %s', (pct, status) => {
    expect(budgetStatus(pct)).toBe(status);
  });

  it('budget usage computes remaining and percent', () => {
    expect(buildBudgetUsage('5000', '3500')).toEqual({ amount: 5000, spent: 3500, remaining: 1500, percentUsed: 70, status: 'approaching' });
    expect(buildBudgetUsage('1000', '0')).toMatchObject({ percentUsed: 0, status: 'normal' });
  });
});
