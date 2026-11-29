import { useContext } from 'react';
import { AuthContext, DateRangeContext } from '../context/contexts';
import { formatCurrency } from '../utils/format';

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

export function useDateRange() {
  const ctx = useContext(DateRangeContext);
  if (!ctx) throw new Error('useDateRange must be used inside <DateRangeProvider>');
  return ctx;
}

/** Formats amounts in the signed-in user's reporting currency. */
export function useCurrency() {
  const { currency } = useAuth();
  return {
    currency,
    format: (amount, options) => formatCurrency(amount, currency, options),
  };
}
