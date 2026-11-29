import { LineChart as LineIcon } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useCurrency } from '../../hooks/useAuth';
import { formatMonthKey, formatShortDate } from '../../utils/format';
import { EmptyState } from '../common/States';
import { AXIS_PROPS, ChartLegend, ChartTooltip, GRID_PROPS, isAllZero, SERIES } from './chartUtils';

/**
 * Line/area trend over time for one or more series.
 * xKey: 'date' (daily) or 'month' (YYYY-MM). series: keys of SERIES.
 */
export default function SpendingTrendChart({
  data,
  xKey = 'date',
  series = ['expenses'],
  height = 260,
  emptyTitle = 'No data for this period',
  zeroLine = false,
}) {
  const { format } = useCurrency();
  const defs = series.map((k) => SERIES[k]);
  // A series that can go negative (savings) is legitimately "non-empty" at zero.
  if (!zeroLine && isAllZero(data, series)) {
    return <EmptyState compact icon={LineIcon} title={emptyTitle} description="Try a different date range." />;
  }
  if (!data?.length) return <EmptyState compact icon={LineIcon} title={emptyTitle} />;

  const formatX = xKey === 'month' ? (k) => formatMonthKey(k) : formatShortDate;
  const formatFull = xKey === 'month' ? (k) => formatMonthKey(k, 'long') : formatShortDate;

  return (
    <div>
      {defs.length > 1 && <ChartLegend items={defs} />}
      <div className={defs.length > 1 ? 'mt-3' : ''} style={{ height }}>
        <ResponsiveContainer width="100%" height="100%" debounce={150}>
          <AreaChart data={data} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
            <defs>
              {defs.map((s) => (
                <linearGradient key={s.key} id={`fill-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={s.color} stopOpacity={defs.length > 1 ? 0.12 : 0.2} />
                  <stop offset="100%" stopColor={s.color} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid {...GRID_PROPS} />
            <XAxis dataKey={xKey} {...AXIS_PROPS} tickFormatter={formatX} minTickGap={24} />
            <YAxis {...AXIS_PROPS} width={64} tickFormatter={(v) => format(v, { compact: true })} />
            {zeroLine && <ReferenceLine y={0} stroke="#94a3b8" />}
            <Tooltip
              cursor={{ stroke: '#94a3b8', strokeWidth: 1, strokeDasharray: '3 3' }}
              content={<ChartTooltip formatLabel={formatFull} formatValue={(v) => format(v)} />}
            />
            {defs.map((s) => (
              <Area
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.label}
                stroke={s.color}
                strokeWidth={2}
                fill={`url(#fill-${s.key})`}
                dot={data.length <= 12 ? { r: 3, strokeWidth: 2, fill: '#fff' } : false}
                activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
