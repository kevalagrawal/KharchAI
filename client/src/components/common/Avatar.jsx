import { useAuth } from '../../hooks/useAuth';

/** Initials avatar for the signed-in user. */
export default function Avatar({ size = 'md' }) {
  const { profile, user } = useAuth();
  const source = profile?.fullName || user?.email || '?';
  const initials = source
    .split(/[\s@._-]/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join('');
  const dims = { sm: 'h-9 w-9 text-xs', md: 'h-11 w-11 text-sm', lg: 'h-16 w-16 text-xl' }[size] ?? 'h-11 w-11 text-sm';
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-bold text-brand-800 ring-2 ring-white shadow-sm ${dims}`} title={source}>
      {initials}
    </span>
  );
}
