import { AlertCircle, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';

export const PAYMENT_METHODS = [
  { value: 'upi', label: 'UPI' },
  { value: 'cash', label: 'Cash' },
  { value: 'debit_card', label: 'Debit card' },
  { value: 'credit_card', label: 'Credit card' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'wallet', label: 'Wallet' },
  { value: 'other', label: 'Other' },
];

export const paymentMethodLabel = (value) => PAYMENT_METHODS.find((p) => p.value === value)?.label ?? value;

export const CURRENCIES = [
  { value: 'INR', label: 'Indian Rupee (₹)' },
  { value: 'USD', label: 'US Dollar ($)' },
  { value: 'EUR', label: 'Euro (€)' },
  { value: 'GBP', label: 'British Pound (£)' },
  { value: 'JPY', label: 'Japanese Yen (¥)' },
  { value: 'AUD', label: 'Australian Dollar (A$)' },
  { value: 'CAD', label: 'Canadian Dollar (C$)' },
  { value: 'SGD', label: 'Singapore Dollar (S$)' },
  { value: 'AED', label: 'UAE Dirham (AED)' },
  { value: 'CHF', label: 'Swiss Franc (CHF)' },
  { value: 'CNY', label: 'Chinese Yuan (¥)' },
  { value: 'ZAR', label: 'South African Rand (R)' },
];

/** Budget warning levels — mirrors the server's budgetStatus(). */
export const BUDGET_STATUS = {
  normal: { label: 'On track', icon: CheckCircle2, bar: 'bg-status-good', text: 'text-status-good', badge: 'bg-green-50 text-green-700 ring-green-600/20' },
  approaching: { label: 'Approaching limit', icon: AlertCircle, bar: 'bg-status-warning', text: 'text-status-warning', badge: 'bg-amber-50 text-amber-700 ring-amber-600/20' },
  critical: { label: 'Almost exhausted', icon: AlertTriangle, bar: 'bg-status-serious', text: 'text-status-serious', badge: 'bg-orange-50 text-orange-700 ring-orange-600/20' },
  exceeded: { label: 'Budget exceeded', icon: XCircle, bar: 'bg-status-critical', text: 'text-status-critical', badge: 'bg-red-50 text-red-700 ring-red-600/20' },
};

export function budgetStatus(percentUsed) {
  if (percentUsed >= 100) return 'exceeded';
  if (percentUsed >= 90) return 'critical';
  if (percentUsed >= 70) return 'approaching';
  return 'normal';
}

export const CATEGORY_COLORS = [
  '#f97316', '#3b82f6', '#ec4899', '#a855f7', '#ef4444', '#6366f1', '#14b8a6', '#eab308',
  '#0ea5e9', '#f43f5e', '#8b5cf6', '#64748b', '#10b981', '#06b6d4', '#22c55e', '#d946ef',
];
