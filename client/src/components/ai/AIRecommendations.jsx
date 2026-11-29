import { AlertCircle, Lightbulb, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { aiService } from '../../services';
import { Skeleton } from '../common/LoadingSkeleton';

const PRIORITY = {
  high: 'bg-red-50 text-red-700 ring-red-600/20',
  medium: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  low: 'bg-slate-100 text-slate-600 ring-slate-500/20',
};

export default function AIRecommendations({ period }) {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      setResult(await aiService.recommendations(period));
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      {loading ? (
        <div className="space-y-3" role="status" aria-label="Generating recommendations">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-xl border border-slate-100 p-4">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="mt-2 h-3 w-5/6" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error.message}</span>
        </div>
      ) : result?.insufficientData ? (
        <p className="text-sm text-slate-600">{result.message}</p>
      ) : result ? (
        <div className="space-y-3">
          {result.recommendations.length === 0 && <p className="text-sm text-slate-600">No specific recommendations right now.</p>}
          {result.recommendations.map((r, i) => (
            <div key={i} className="rounded-xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900">{r.title}</p>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${PRIORITY[r.priority]}`}>{r.priority} priority</span>
              </div>
              <p className="mt-1.5 text-sm text-slate-600">{r.detail}</p>
            </div>
          ))}
          {result.note && <p className="text-xs text-slate-500">{result.note}</p>}
        </div>
      ) : (
        <p className="text-sm text-slate-500">Personalised suggestions based on your spending patterns, budgets and recent months.</p>
      )}
      <button type="button" className={`${result ? 'btn-secondary' : 'btn-primary'} mt-4`} onClick={generate} disabled={loading}>
        {result ? <RefreshCw className="h-4 w-4" /> : <Lightbulb className="h-4 w-4" />}
        {loading ? 'Thinking…' : result ? 'Refresh' : 'Get recommendations'}
      </button>
    </div>
  );
}
