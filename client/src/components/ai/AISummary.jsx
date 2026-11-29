import { AlertCircle, Crown, Lightbulb, RefreshCw, Sparkles, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import { useCurrency } from '../../hooks/useAuth';
import { aiService } from '../../services';
import { formatDateTime, formatPercent } from '../../utils/format';
import { Skeleton } from '../common/LoadingSkeleton';

const cacheKey = (p) => `ai-summary:v2:${p.startDate}:${p.endDate}`;

function readCache(period) {
  try {
    const raw = sessionStorage.getItem(cacheKey(period));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeCache(period, value) {
  try {
    sessionStorage.setItem(cacheKey(period), JSON.stringify(value));
  } catch {
    /* storage unavailable — caching is optional */
  }
}

function List({ icon: Icon, title, items, tone }) {
  if (!items?.length) return null;
  return (
    <div>
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
        <Icon className={`h-3.5 w-3.5 ${tone}`} /> {title}
      </p>
      <ul className="mt-2 space-y-2">
        {items.map((text, i) => (
          <li key={i} className="flex gap-2 text-sm leading-relaxed text-slate-700">
            <span className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${tone.replace('text-', 'bg-')}`} aria-hidden="true" />
            {text}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * AI spending summary + money-saving tips for a period, generated from the
 * user's own records. Generated on demand (AI rate limits); the latest result
 * per period is kept for the browser session.
 */
export default function AISummary({ period }) {
  const { format } = useCurrency();
  const [result, setResult] = useState(() => readCache(period));
  const [resultKey, setResultKey] = useState(() => cacheKey(period));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Period changed: show the cached summary for the new period, if any.
  if (resultKey !== cacheKey(period)) {
    setResultKey(cacheKey(period));
    setResult(readCache(period));
    setError(null);
  }

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      const data = await aiService.summary(period);
      setResult(data);
      if (!data.insufficientData) writeCache(period, data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      {loading ? (
        <div className="space-y-2.5" role="status" aria-label="Generating summary">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="mt-4 h-4 w-2/3" />
        </div>
      ) : error ? (
        <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error.message} The rest of the app keeps working.</span>
        </div>
      ) : result?.insufficientData ? (
        <p className="text-sm text-slate-600">{result.message}</p>
      ) : result ? (
        <div className="space-y-5">
          <p className="text-sm leading-relaxed text-slate-700">{result.summary}</p>
          {result.highestCategory && (
            <div className="flex items-center gap-3 rounded-xl bg-brand-50 px-3.5 py-2.5">
              <Crown className="h-4 w-4 shrink-0 text-brand-700" />
              <p className="text-sm text-brand-900">
                Highest spending: <span className="font-semibold">{result.highestCategory.name}</span>{' '}
                <span className="tabular text-brand-700">
                  · {format(result.highestCategory.amount)} ({formatPercent(result.highestCategory.sharePercent)} of expenses)
                </span>
              </p>
            </div>
          )}
          <List icon={TrendingUp} title="Unusual or increasing" items={result.unusualExpenses} tone="text-series-expense" />
          <List icon={Lightbulb} title="Money-saving tips" items={result.savingTips} tone="text-series-income" />
          {result.generatedAt && <p className="text-xs text-slate-400">Generated {formatDateTime(result.generatedAt)} from your recorded transactions.</p>}
        </div>
      ) : (
        <p className="text-sm text-slate-500">
          Get a short summary of this period's spending, your highest category, rising expenses and practical saving tips, all based on your actual records.
        </p>
      )}

      <button type="button" className={`${result ? 'btn-secondary' : 'btn-primary'} mt-4`} onClick={generate} disabled={loading}>
        {result ? <RefreshCw className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
        {loading ? 'Analysing…' : result ? 'Regenerate' : 'Get AI insights'}
      </button>
    </div>
  );
}
