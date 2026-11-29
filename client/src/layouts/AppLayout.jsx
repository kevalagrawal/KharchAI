import { motion } from 'motion/react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import ChatWidget from '../components/ai/ChatWidget';
import Sidebar, { RAIL_WIDTH } from '../components/common/Sidebar';
import MobileTabBar from '../components/mobile/MobileTabBar';
import MobileTopBar from '../components/mobile/MobileTopBar';
import TransactionModal from '../components/transactions/TransactionModal';
import { useCategories } from '../hooks/useCategories';
import { emitDataChanged } from '../hooks/useDataChanged';

const PAGE_ORDER = ['/dashboard', '/transactions', '/budgets', '/analytics', '/categories', '/ai-insights', '/profile'];

export default function AppLayout() {
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [quickAdd, setQuickAdd] = useState(null); // 'expense' | 'income' | null
  const contentRef = useRef(null);
  const { pathname } = useLocation();
  const { categories } = useCategories();
  // The AI Insights page already embeds the full assistant.
  const showWidget = pathname !== '/ai-insights';

  // Which way to slide the next page in (based on tab order).
  const [nav, setNav] = useState({ path: pathname, direction: 0 });
  if (nav.path !== pathname) {
    const from = PAGE_ORDER.indexOf(nav.path);
    const to = PAGE_ORDER.indexOf(pathname);
    setNav({ path: pathname, direction: from === -1 || to === -1 ? 0 : Math.sign(to - from) });
  }

  // Hovering the rail must NOT re-render the page: the sidebar owns its
  // hover state and we only update a CSS variable here (one cheap layout).
  const handleRailWidth = useCallback((px) => {
    contentRef.current?.style.setProperty('--rail-w', `${px}px`);
  }, []);

  const openAssistant = useCallback(() => setAssistantOpen(true), []);
  // Stable context so pages that read it don't re-render needlessly.
  const outletContext = useMemo(() => ({ openAssistant }), [openAssistant]);

  return (
    <div className="min-h-screen">
      {/* Desktop: hover-expand rail. Phones/tablets: app-style top bar + taskbar. */}
      <Sidebar onWidthChange={handleRailWidth} />
      <div ref={contentRef} className="overflow-x-clip lg:pl-[var(--rail-w)]" style={{ '--rail-w': `${RAIL_WIDTH.collapsed}px` }}>
        <MobileTopBar />
        <main className="mx-auto w-full max-w-350 px-4 pb-[calc(env(safe-area-inset-bottom)+7rem)] pt-5 sm:px-6 lg:px-8 lg:pb-28 lg:pt-8">
          {/* iOS-style page change: slide in from the side you navigated towards. */}
          <motion.div
            key={pathname}
            initial={{ opacity: 0, x: nav.direction * 28 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 36, mass: 0.8 }}
          >
            {/* Pages can open the floating assistant (e.g. dashboard quick actions). */}
            <Outlet context={outletContext} />
          </motion.div>
        </main>
      </div>

      <MobileTabBar onAddTransaction={setQuickAdd} onOpenAssistant={openAssistant} />
      {showWidget && <ChatWidget open={assistantOpen} onOpenChange={setAssistantOpen} />}

      <TransactionModal
        open={Boolean(quickAdd)}
        defaults={quickAdd ? { type: quickAdd } : undefined}
        categories={categories}
        onClose={() => setQuickAdd(null)}
        onSaved={emitDataChanged}
      />
    </div>
  );
}
