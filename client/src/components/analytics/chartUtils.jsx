// Shared chart pieces: series colors, tooltip, legend, axis styling.
// Income/expense/savings use validated categorical slots 1–3.

export const SERIES = {
  income: { key: 'income', label: 'Income', color: '#0a8063' },
  expenses: { key: 'expenses', label: 'Expenses', color: '#d9702a' },
  savings: { key: 'savings', label: 'Savings', color: '#1b5e50' },
};

export const AXIS_PROPS = {
  stroke: '#94a3b8',
  tick: { fill: '#64748b', fontSize: 12 },
  tickLine: false,
  axisLine: false,
};

export const GRID_PROPS = { stroke: '#e2e8f0', strokeDasharray: '0', vertical: false };

export function ChartLegend({ items }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: item.color }} aria-hidden="true" />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/** Tooltip body: label + one row per series, values in text ink. */
export function ChartTooltip({ active, payload, label, formatLabel = (l) => l, formatValue }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-40 rounded-xl border border-slate-200 bg-white/95 px-3 py-2.5 text-xs shadow-lg backdrop-blur">
      <p className="mb-1.5 font-medium text-slate-900">{formatLabel(label)}</p>
      <ul className="space-y-1">
        {payload.map((p) => (
          <li key={p.dataKey ?? p.name} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-500">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: p.color ?? p.payload?.fill }} aria-hidden="true" />
              {p.name}
            </span>
            <span className="tabular font-medium text-slate-900">{formatValue(p.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const isAllZero = (rows, keys) => !rows?.length || rows.every((r) => keys.every((k) => !Number(r[k])));
