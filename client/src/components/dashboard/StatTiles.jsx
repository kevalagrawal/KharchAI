import { ArrowDown, ArrowUp, Wallet } from 'lucide-react';
import { formatPercent } from '../../utils/format';
import { Skeleton } from '../common/LoadingSkeleton';

/** Small change chip: green when the move is good, red when bad. */
export function ChangeBadge({ value, goodWhen = 'up', suffix = '' }) {
  if (value === null || value === undefined) return null;
  const good = goodWhen === 'up' ? value >= 0 : value <= 0;
  return (
    <span
      className={`tabular inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
        good ? 'bg-brand-100 text-brand-800' : 'bg-red-100 text-red-700'
      }`}
    >
      {formatPercent(value, { signed: true })}
      {suffix}
    </span>
  );
}

function TileSkeleton({ className = '' }) {
  return (
    <div className={`card p-5 ${className}`} role="status" aria-label="Loading">
      <Skeleton className="h-3.5 w-24" />
      <Skeleton className="mt-4 h-8 w-40" />
      <Skeleton className="mt-3 h-3 w-16" />
    </div>
  );
}

/**
 * Income / expense tile: label on the left, big figure on the right,
 * change vs the previous period in the corner.
 */
export function FlowTile({ label, value, change, direction, caption, loading }) {
  if (loading) return <TileSkeleton />;
  const isUp = direction === 'up';
  const Arrow = isUp ? ArrowUp : ArrowDown;
  return (
    <div className="card relative flex min-h-[132px] flex-col justify-between p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="max-w-[5.5rem] text-sm font-semibold leading-snug text-slate-800">{label}</p>
        <ChangeBadge value={change} goodWhen={isUp ? 'up' : 'down'} />
      </div>
      <p className="tabular mt-2 truncate text-right text-[28px] font-bold leading-none tracking-tight text-slate-900 sm:text-[32px]" title={value}>
        {value}
      </p>
      <div className="mt-3 flex items-end justify-between">
        <Arrow className={`h-4 w-4 ${isUp ? 'text-series-income' : 'text-series-expense'}`} aria-hidden="true" />
        <span className="text-right text-[11px] leading-tight text-slate-500">{caption}</span>
      </div>
    </div>
  );
}

/** Compact tile: label, icon, figure, optional chip + caption. */
export function MiniTile({ label, value, sub, badge, icon: Icon = Wallet, loading, children, className = '' }) {
  if (loading) return <TileSkeleton className={className} />;
  return (
    <div className={`card flex flex-col p-5 ${className}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-800">{label}</p>
          {sub && <p className="mt-0.5 text-[11px] text-brand-600">{sub}</p>}
        </div>
        <span className="flex h-7 w-7 items-center justify-center rounded-full border border-brand-200 text-brand-700">
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <p className="tabular mt-4 truncate text-[26px] font-bold leading-none tracking-tight text-slate-900" title={value}>
        {value}
      </p>
      {/* mt-auto keeps the footer at the bottom when the tile is stretched */}
      <div className="mt-auto flex min-h-5 flex-wrap items-center gap-2 pt-3 text-[11px] text-slate-500">{badge}</div>
      {children}
    </div>
  );
}
