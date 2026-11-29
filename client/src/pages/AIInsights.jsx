import { AlertTriangle, Lightbulb, MessageSquare, ShieldCheck, Sparkles } from 'lucide-react';
import AIChatInterface from '../components/ai/AIChatInterface';
import AIRecommendations from '../components/ai/AIRecommendations';
import AISummary from '../components/ai/AISummary';
import DateRangeFilter from '../components/common/DateRangeFilter';
import PageHeader, { SectionCard } from '../components/common/PageHeader';
import { useAsync } from '../hooks/useAsync';
import { useDateRange } from '../hooks/useAuth';
import { healthService } from '../services';

export default function AIInsights() {
  const { params } = useDateRange();
  const health = useAsync(() => healthService.check(), []);
  const aiDisabled = health.data && !health.data.aiEnabled;

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Insights"
        description="Summaries, recommendations and answers generated from your own financial data."
        actions={<DateRangeFilter />}
      />

      {aiDisabled && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="alert">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-medium">AI features are not configured on the server</p>
            <p className="mt-0.5 text-amber-800">
              Set <code>GROQ_API_KEY</code> and <code>GROQ_MODEL</code> in <code>server/.env</code> and restart the API. Everything else in the app keeps working.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard
          title={
            <span className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-brand-600" /> Financial summary
            </span>
          }
          description="For the selected period"
        >
          <AISummary period={params} />
        </SectionCard>
        <SectionCard
          title={
            <span className="flex items-center gap-1.5">
              <Lightbulb className="h-4 w-4 text-brand-600" /> Recommendations
            </span>
          }
          description="Ways to improve, grounded in your numbers"
        >
          <AIRecommendations period={params} />
        </SectionCard>
      </div>

      <SectionCard
        title={
          <span className="flex items-center gap-1.5">
            <MessageSquare className="h-4 w-4 text-brand-600" /> Ask your finances
          </span>
        }
        description="The assistant sees totals for this month, last month, this year, the last 6 months, your budgets and the selected period."
        bodyClassName="p-0"
      >
        <AIChatInterface period={params} disabled={Boolean(aiDisabled)} />
      </SectionCard>

      <p className="flex items-center justify-center gap-1.5 text-center text-xs text-slate-400">
        <ShieldCheck className="h-3.5 w-3.5" />
        Only aggregated figures computed from your records are sent to the AI. It cannot query or modify your data. AI output can be wrong; verify important numbers.
      </p>
    </div>
  );
}
