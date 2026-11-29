import { AlertTriangle, MessageSquare, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useDateRange } from '../../hooks/useAuth';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useIsPhone } from '../../hooks/useMediaQuery';
import { healthService } from '../../services';
import { formatRangeLabel } from '../../utils/dateRanges';
import { LogoMark, SpinningLogoMark } from '../common/Logo';
import AIChatInterface from './AIChatInterface';
import AISummary from './AISummary';

const TABS = [
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'insights', label: 'Insights', icon: Sparkles },
];

/**
 * Floating "KharchAI" assistant (bottom-right). Chat about your finances or
 * generate insights for the currently selected period. The panel stays
 * mounted while closed so the conversation survives open/close.
 */
export default function ChatWidget({ open, onOpenChange }) {
  const { params, startDate, endDate } = useDateRange();
  const [tab, setTab] = useState('chat');
  const isPhone = useIsPhone();
  // On phones the chat is full-screen: freeze the page behind it so only the chat scrolls.
  useBodyScrollLock(open && isPhone);
  const [aiEnabled, setAiEnabled] = useState(null); // null = unknown
  const [everOpened, setEverOpened] = useState(false);

  if (open && !everOpened) setEverOpened(true);

  // Check AI availability the first time the panel opens.
  useEffect(() => {
    if (!everOpened || aiEnabled !== null) return undefined;
    let cancelled = false;
    healthService.check().then(
      (h) => !cancelled && setAiEnabled(Boolean(h?.aiEnabled)),
      () => !cancelled && setAiEnabled(false),
    );
    return () => {
      cancelled = true;
    };
  }, [everOpened, aiEnabled]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onOpenChange(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onOpenChange]);

  return (
    <>
      {everOpened && (
        <div
          role="dialog"
          aria-label="KharchAI assistant"
          aria-hidden={!open}
          className={`fixed z-[60] flex flex-col overflow-hidden overscroll-none bg-white shadow-2xl transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] max-sm:inset-x-0 max-sm:top-0 max-sm:h-[100dvh] max-sm:w-full sm:bottom-6 sm:right-6 sm:h-[640px] sm:max-h-[calc(100dvh-3rem)] sm:w-[400px] sm:rounded-3xl sm:border sm:border-slate-200 ${
            open ? 'pointer-events-auto translate-y-0 opacity-100' : 'pointer-events-none max-sm:translate-y-full sm:translate-y-4 sm:opacity-0'
          }`}
        >
          <div className="flex items-center gap-3 shrink-0 bg-linear-to-br from-brand-700 to-brand-900 px-4 pb-3.5 pt-[max(env(safe-area-inset-top),0.875rem)] text-white sm:pt-3.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10">
              <LogoMark inverted className="h-7 w-7" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-bold leading-tight">KharchAI</p>
              <p className="truncate text-[11px] text-brand-100/80">Your money assistant · {formatRangeLabel(startDate, endDate)}</p>
            </div>
            <button type="button" onClick={() => onOpenChange(false)} className="flex h-9 w-9 items-center justify-center rounded-full text-white/80 hover:bg-white/10 hover:text-white" aria-label="Close assistant">
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex shrink-0 gap-1 border-b border-slate-100 p-2" role="tablist">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-sm font-medium transition ${
                  tab === id ? 'bg-brand-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </div>

          {aiEnabled === false && (
            <div className="flex items-start gap-2 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              AI is unavailable right now (not configured or unreachable). The rest of the app works normally.
            </div>
          )}

          <div className={`min-h-0 flex-1 ${tab === 'chat' ? 'flex flex-col' : 'hidden'}`}>
            <AIChatInterface period={params} disabled={aiEnabled === false} heightClass="h-full" compact active={open && tab === 'chat'} />
          </div>
          <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 ${tab === 'insights' ? '' : 'hidden'}`}>
            <p className="mb-3 text-xs text-slate-500">Spending summary, highest category, rising expenses and saving tips for the period selected on the dashboard.</p>
            <AISummary period={params} />
          </div>
        </div>
      )}

      {/* Launcher: hidden while the panel is open (the panel has its own close button). */}
      {!open && (
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          aria-label="Open KharchAI assistant"
          aria-expanded={false}
          className="group fixed bottom-5 right-5 z-50 hidden lg:flex h-14 items-center gap-2 rounded-full bg-brand-900 pl-2 pr-2 text-white shadow-xl shadow-brand-900/30 ring-4 ring-white transition hover:bg-brand-800 sm:bottom-6 sm:right-6 sm:pr-5"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10">
            <SpinningLogoMark inverted className="h-7 w-7" />
          </span>
          <span className="hidden text-sm font-semibold sm:inline">Ask KharchAI</span>
        </button>
      )}
    </>
  );
}
