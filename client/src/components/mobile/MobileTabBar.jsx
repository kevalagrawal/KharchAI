import {
  ArrowDownCircle,
  ArrowLeftRight,
  ArrowUpCircle,
  BarChart3,
  House,
  Lightbulb,
  LogOut,
  PiggyBank,
  Plus,
  Settings,
  Sparkles,
  Tags,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';

const TABS = [
  { to: '/dashboard', label: 'Home', icon: House },
  { to: '/transactions', label: 'Activity', icon: ArrowLeftRight },
  { to: '/budgets', label: 'Budgets', icon: PiggyBank },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
];

const EASE = [0.32, 0.72, 0, 1];
const panelMotion = {
  initial: { opacity: 0, scale: 0.92, y: 16 },
  animate: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.2, ease: EASE, staggerChildren: 0.018 } },
  exit: { opacity: 0, scale: 0.95, y: 10, transition: { duration: 0.12 } },
};
const tileMotion = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.16, ease: EASE } },
};

/**
 * Phone "taskbar": floating tab bar + a round action button that opens a
 * grid of quick actions (like a native app's action sheet).
 */
export default function MobileTabBar({ onAddTransaction, onOpenAssistant }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { signOut } = useAuth();

  // Close on navigation and on Escape.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const run = (fn) => () => {
    setOpen(false);
    fn();
  };

  const actions = [
    { label: 'Expense', icon: ArrowDownCircle, onClick: run(() => onAddTransaction('expense')) },
    { label: 'Income', icon: ArrowUpCircle, onClick: run(() => onAddTransaction('income')) },
    { label: 'Budget', icon: PiggyBank, onClick: run(() => navigate('/budgets')) },
    { label: 'Categories', icon: Tags, onClick: run(() => navigate('/categories')) },
    { label: 'Ask AI', icon: Sparkles, onClick: run(onOpenAssistant) },
    { label: 'Insights', icon: Lightbulb, onClick: run(() => navigate('/ai-insights')) },
    { label: 'Settings', icon: Settings, onClick: run(() => navigate('/profile')) },
    {
      label: 'Sign out',
      icon: LogOut,
      danger: true,
      onClick: run(() => signOut().then(() => toast.success('Signed out'), (err) => toast.error(err.message || 'Could not sign out'))),
    },
  ];

  return (
    <div className="lg:hidden">
      <AnimatePresence>
        {open && (
          <motion.div
            key="scrim"
            className="fixed inset-0 z-40 bg-slate-950/35 backdrop-blur-[2px]"
            onClick={() => setOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <motion.div
            key="panel"
            role="dialog"
            aria-label="Quick actions"
            className="fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+5.75rem)] z-50 mx-auto max-w-md rounded-[30px] border border-white/10 bg-[#101a17]/95 p-4 shadow-2xl backdrop-blur-xl"
            style={{ transformOrigin: 'bottom right' }}
            {...panelMotion}
          >
            <div className="grid grid-cols-4 gap-x-2 gap-y-4">
              {actions.map(({ label, icon: Icon, onClick, danger }) => (
                <motion.button key={label} type="button" onClick={onClick} variants={tileMotion} className="group flex flex-col items-center gap-1.5 focus-visible:outline-none">
                  <span
                    className={`flex aspect-square w-full max-w-[72px] items-center justify-center rounded-[20px] bg-white/[0.08] transition group-hover:bg-white/15 group-active:scale-95 group-focus-visible:ring-2 group-focus-visible:ring-white/40 ${
                      danger ? 'text-red-300' : 'text-white'
                    }`}
                  >
                    <Icon className="h-6 w-6" strokeWidth={1.8} />
                  </span>
                  <span className="text-[11px] font-medium text-white/80">{label}</span>
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <nav
        className="fixed inset-x-0 bottom-0 z-50 flex items-center gap-3 px-4 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-2"
        aria-label="App navigation"
      >
        <div className="flex h-[60px] flex-1 items-center justify-around rounded-full border border-white/10 bg-brand-900/95 px-2 shadow-xl shadow-brand-900/25 backdrop-blur-xl">
          {TABS.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} aria-label={label} title={label} className="relative flex h-12 w-14 items-center justify-center rounded-full">
              {({ isActive }) => (
                <>
                  {/* The white bubble glides between tabs (shared layout animation). */}
                  {isActive && (
                    <motion.span layoutId="tab-bubble" className="absolute inset-0 rounded-full bg-white shadow-sm" transition={{ type: 'spring', stiffness: 520, damping: 38, mass: 0.7 }} />
                  )}
                  <Icon className={`relative h-[22px] w-[22px] transition-colors duration-200 ${isActive ? 'text-brand-900' : 'text-white/60'}`} strokeWidth={2} />
                </>
              )}
            </NavLink>
          ))}
        </div>
        <motion.button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? 'Close quick menu' : 'Open quick menu'}
          aria-expanded={open}
          whileTap={{ scale: 0.92 }}
          className="flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-full border border-white/10 bg-brand-900 text-white shadow-xl shadow-brand-900/30"
        >
          <motion.span animate={{ rotate: open ? 45 : 0 }} transition={{ duration: 0.18, ease: EASE }} className="flex">
            <Plus className="h-6 w-6" strokeWidth={2.2} />
          </motion.span>
        </motion.button>
      </nav>
    </div>
  );
}
