import { BarChart3 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useCurrency } from '../../hooks/useAuth';
import { formatMonthKey, formatShortDate } from '../../utils/format';
import { EmptyState } from '../common/States';
import { AXIS_PROPS, ChartLegend, ChartTooltip, GRID_PROPS, isAllZero, SERIES } from './chartUtils';

/**
 * Grouped bars: income vs expenses per day or per month.
 * data: [{ period: 'YYYY-MM-DD' | 'YYYY-MM', income, expenses }]
 */
export default function IncomeExpenseChart({ data, granularity = 'month', height = 280 }) {
  const { format } = useCurrency();
  if (isAllZero(data, ['income', 'expenses'])) {
    return <EmptyState compact icon={BarChart3} title="No income or expenses in this period" description="Add transactions or choose a different date range." />;
  }

  const formatX = granularity === 'day' ? formatShortDate : (k) => formatMonthKey(k);
  const formatFull = granularity === 'day' ? (d) => formatShortDate(d) : (k) => formatMonthKey(k, 'long');

  return (
    <div>
      <ChartLegend items={[SERIES.income, SERIES.expenses]} />
      <div className="mt-3" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%" debounce={150}>
          <BarChart data={data} barGap={2} barCategoryGap={data.length > 20 ? '15%' : '25%'} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid {...GRID_PROPS} />
            <XAxis dataKey="period" {...AXIS_PROPS} tickFormatter={formatX} minTickGap={16} />
            <YAxis {...AXIS_PROPS} width={64} tickFormatter={(v) => format(v, { compact: true })} />
            <Tooltip cursor={{ fill: '#f1f5f9' }} content={<ChartTooltip formatLabel={formatFull} formatValue={(v) => format(v)} />} />
            <Bar dataKey="income" name={SERIES.income.label} fill={SERIES.income.color} radius={[4, 4, 0, 0]} maxBarSize={28} />
            <Bar dataKey="expenses" name={SERIES.expenses.label} fill={SERIES.expenses.color} radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
