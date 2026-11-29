import { ArrowLeftRight, BarChart3, LayoutDashboard, LogOut, PiggyBank, Settings, Sparkles, Tags } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { SpinningLogoMark, Wordmark } from './Logo';

export const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/budgets', label: 'Budgets', icon: PiggyBank },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/categories', label: 'Categories', icon: Tags },
  { to: '/ai-insights', label: 'AI Insights', icon: Sparkles },
  { to: '/profile', label: 'Settings', icon: Settings },
];

/** Rail widths (px) incl. the 12px outer margin — AppLayout pads content by these. */
export const RAIL_WIDTH = { collapsed: 88, expanded: 252 };

/** Short, crisp ease for the rail (no spring tail, no delay). */
export const RAIL_TRANSITION = { duration: 0.16, ease: [0.32, 0.72, 0, 1] };

const labelMotion = {
  initial: { opacity: 0, x: -4 },
  animate: { opacity: 1, x: 0, transition: { duration: 0.12 } },
  exit: { opacity: 0, transition: { duration: 0.06 } },
};

function useSignOut() {
  const { signOut } = useAuth();
  return async () => {
    try {
      await signOut();
      toast.success('Signed out');
    } catch (err) {
      toast.error(err.message || 'Could not sign out');
    }
  };
}

function Label({ show, children }) {
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.span className="overflow-hidden whitespace-nowrap" {...labelMotion}>
          {children}
        </motion.span>
      )}
    </AnimatePresence>
  );
}

function RailLink({ to, label, icon: Icon, expanded }) {
  return (
    <NavLink
      to={to}
      aria-label={label}
      title={expanded ? undefined : label}
      className={({ isActive }) =>
        `relative flex h-12 items-center gap-3.5 pl-[18px] text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
          isActive ? 'rail-active rounded-l-full bg-canvas text-brand-900' : 'mr-3 rounded-full text-white/65 hover:bg-white/10 hover:text-white'
        }`
      }
    >
      <Icon className="h-5 w-5 shrink-0" />
      <Label show={expanded}>{label}</Label>
    </NavLink>
  );
}

function SignOutButton({ expanded }) {
  const handleSignOut = useSignOut();
  return (
    <button
      type="button"
      onClick={handleSignOut}
      aria-label="Sign out"
      title={expanded ? undefined : 'Sign out'}
      className="mr-3 flex h-12 w-[calc(100%-0.75rem)] items-center gap-3.5 rounded-full pl-[18px] text-sm font-semibold text-white/65 transition-colors hover:bg-red-500/15 hover:text-red-300"
    >
      <LogOut className="h-5 w-5 shrink-0" />
      <Label show={expanded}>Sign out</Label>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Desktop: dark rail that expands on hover (or keyboard focus)       */
/* ------------------------------------------------------------------ */

/**
 * Owns its own hover state so expanding never re-renders the page; it only
 * reports the new width (AppLayout applies it as a CSS variable).
 */
function Rail({ onWidthChange }) {
  const [expanded, setExpanded] = useState(false);

  const set = (next) => {
    setExpanded(next);
    onWidthChange?.(next ? RAIL_WIDTH.expanded : RAIL_WIDTH.collapsed);
  };

  return (
    <motion.aside
      className="fixed bottom-3 left-3 top-3 z-30 hidden flex-col rounded-[28px] bg-brand-900 py-5 shadow-xl shadow-brand-900/20 will-change-[width] lg:flex"
      initial={false}
      animate={{ width: (expanded ? RAIL_WIDTH.expanded : RAIL_WIDTH.collapsed) - 12 }}
      transition={RAIL_TRANSITION}
      onPointerEnter={() => set(true)}
      onPointerLeave={() => set(false)}
      onFocus={() => !expanded && set(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && set(false)}
      data-expanded={expanded}
      aria-label="Sidebar"
    >
      <div className="flex items-center gap-3 px-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
          <SpinningLogoMark className="h-7 w-7" />
        </span>
        <Label show={expanded}>
          <Wordmark inverted className="text-lg" />
        </Label>
      </div>

      <nav className="mt-10 flex flex-1 flex-col gap-2 pl-3" aria-label="Main">
        {NAV_ITEMS.map((item) => (
          <RailLink key={item.to} {...item} expanded={expanded} />
        ))}
      </nav>

      <div className="pl-3">
        <SignOutButton expanded={expanded} />
      </div>
    </motion.aside>
  );
}

/** Desktop navigation. On phones/tablets the app uses MobileTopBar + MobileTabBar instead. */
export default function Sidebar({ onWidthChange }) {
  return <Rail onWidthChange={onWidthChange} />;
}
