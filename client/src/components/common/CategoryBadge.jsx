import { CategoryGlyph } from '../../utils/icons';

export function CategoryIcon({ icon, color = '#64748b', size = 'md' }) {
  const dims = { sm: 'h-7 w-7', md: 'h-9 w-9', lg: 'h-11 w-11' }[size];
  const iconDims = { sm: 'h-3.5 w-3.5', md: 'h-4 w-4', lg: 'h-5 w-5' }[size];
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-xl ${dims}`} style={{ backgroundColor: `${color}1a`, color }}>
      <CategoryGlyph name={icon} className={iconDims} />
    </span>
  );
}

export default function CategoryBadge({ category }) {
  if (!category) return <span className="text-xs text-slate-400">Uncategorised</span>;
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-slate-100 py-0.5 pl-1.5 pr-2.5 text-xs font-medium text-slate-700">
      <CategoryGlyph name={category.icon} className="h-3.5 w-3.5 shrink-0" style={{ color: category.color }} />
      <span className="truncate">{category.name}</span>
    </span>
  );
}
