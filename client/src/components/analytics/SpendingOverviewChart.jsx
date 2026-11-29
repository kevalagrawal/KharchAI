import { BarChart3 } from 'lucide-react';
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { formatMonthKey } from '../../utils/format';
import { EmptyState } from '../common/States';
import { ChartTooltip } from './chartUtils';

const BAR = '#b4d5ca';
const BAR_ACTIVE = '#144a3f';

/**
 * Monthly spending for a year: one bar per month, the selected month
 * highlighted and labelled. Clicking a bar selects that month.
 */
export default function SpendingOverviewChart({ months, activeKey, onSelect, format, height = 220 }) {
  if (!months?.length || months.every((m) => !m.expenses)) {
    return <EmptyState compact icon={BarChart3} title="No spending recorded this year" description="Monthly totals appear as you add expenses." />;
  }
  const data = months.map((m) => ({ ...m, label: formatMonthKey(m.month).split(' ')[0] }));

  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%" debounce={150}>
        <BarChart data={data} margin={{ top: 28, right: 0, left: 0, bottom: 0 }} barCategoryGap="22%">
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: '#64748b', fontSize: 11 }} interval={0} />
          <Tooltip
            cursor={{ fill: '#f1f5f9', radius: 8 }}
            content={<ChartTooltip formatValue={(v) => format(v)} />}
          />
          <Bar
            dataKey="expenses"
            name="Spent"
            radius={[8, 8, 3, 3]}
            minPointSize={4}
            onClick={(d) => onSelect?.(d.month ?? d.payload?.month)}
            className="cursor-pointer"
          >
            {data.map((m) => (
              <Cell key={m.month} fill={m.month === activeKey ? BAR_ACTIVE : BAR} />
            ))}
            <LabelList
              dataKey="expenses"
              position="top"
              content={({ x, y, width, value, index }) =>
                data[index]?.month === activeKey && value ? (
                  <g>
                    <rect x={x + width / 2 - 30} y={y - 24} width="60" height="18" rx="6" fill="#d7ebe4" />
                    <text x={x + width / 2} y={y - 11.5} textAnchor="middle" fontSize="10" fontWeight="600" fill="#0f3a32">
                      {format(value, { compact: true })}
                    </text>
                  </g>
                ) : null
              }
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
