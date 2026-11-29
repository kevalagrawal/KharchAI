import { ArrowDownCircle, ArrowUpCircle, Lightbulb, PiggyBank, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCurrency } from '../../hooks/useAuth';
import { aiService } from '../../services';
import RichText from '../ai/RichText';
import { SpinningLogoMark } from '../common/Logo';
import { Skeleton } from '../common/LoadingSkeleton';

const pillBase =
  'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 disabled:cursor-not-allowed disabled:opacity-60';
const pillOutline = `${pillBase} border border-slate-200 bg-white text-slate-700 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-800`;

/**
 * Money-saving tip for the transaction the user just added (Groq, grounded in
 * that category's real figures). Stays quiet until something is added.
 */
function SavingTip({ transaction }) {
  const { format } = useCurrency();
  const [result, setResult] = useState({ id: null, tip: null, error: null });
  const [dismissedId, setDismissedId] = useState(null);

  const id = transaction?.id ?? null;
  const loading = Boolean(id) && result.id !== id;

  useEffect(() => {
    if (!id) return undefined;
    let cancelled = false;
    aiService.transactionTip(id).then(
      (data) => !cancelled && setResult({ id, tip: data.tip, error: null }),
      (err) => !cancelled && setResult({ id, tip: null, error: err }),
    );
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (!id || dismissedId === id) {
    return (
      <p className="flex items-center gap-2 text-xs text-slate-500">
        <Lightbulb className="h-4 w-4 shrink-0 text-brand-600" />
        Add a transaction to get a quick money-saving tip.
      </p>
    );
  }

  const label = `${transaction.description || transaction.category?.name || 'Transaction'} · ${transaction.type === 'income' ? '+' : '−'}${format(transaction.amount)}`;

  return (
    <div className="relative flex gap-3 rounded-2xl bg-brand-50/70 px-3.5 py-3 pr-9" role="status" aria-live="polite">
      <SpinningLogoMark className="mt-0.5 h-7 w-7" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-brand-700">Saving tip · {label}</p>
        {loading ? (
          <div className="mt-1.5 space-y-1.5" aria-label="Generating tip">
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-3/4" />
          </div>
        ) : result.error ? (
          <p className="mt-1 text-sm text-slate-600">Tip unavailable right now: {result.error.message}</p>
        ) : (
          <RichText text={result.tip} className="mt-1 [&_p]:text-[13px]" />
        )}
      </div>
      <button type="button" onClick={() => setDismissedId(id)} className="absolute right-2 top-2 rounded-full p-1 text-slate-400 hover:bg-white hover:text-slate-600" aria-label="Dismiss tip">
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

/**
 * Dashboard action bar: four quick actions on the left and, on the right, a
 * money-saving tip for the most recently added transaction.
 */
export default function QuickActions({ categories, onAdd, onAskAI, lastAdded }) {
  const noCategories = categories.length === 0;

  return (
    <section className="card p-4 sm:p-5" aria-label="Quick actions">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center">
        <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <button type="button" onClick={() => onAdd({ type: 'expense' })} disabled={noCategories} className={`${pillBase} bg-brand-800 text-white shadow-sm hover:bg-brand-900`}>
            <ArrowDownCircle className="h-4 w-4" /> Add expense
          </button>
          <button type="button" onClick={() => onAdd({ type: 'income' })} disabled={noCategories} className={pillOutline}>
            <ArrowUpCircle className="h-4 w-4 text-series-income" /> Add income
          </button>
          <Link to="/budgets" className={pillOutline}>
            <PiggyBank className="h-4 w-4 text-brand-600" /> Set budget
          </Link>
          <button type="button" onClick={onAskAI} disabled={!onAskAI} className={pillOutline}>
            <Sparkles className="h-4 w-4 text-brand-600" /> Ask KharchAI
          </button>
        </div>

        <div className="min-w-0 flex-1 border-t border-slate-100 pt-4 xl:border-l xl:border-t-0 xl:pl-5 xl:pt-0">
          <SavingTip transaction={lastAdded} />
        </div>
      </div>
    </section>
  );
}
