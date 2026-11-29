import { X } from 'lucide-react';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useIsPhone } from '../../hooks/useMediaQuery';

const SHEET_SPRING = { type: 'spring', stiffness: 420, damping: 38, mass: 0.8 };

/**
 * Accessible modal: Escape / backdrop closes, focus moves inside, body scroll
 * is locked. On phones it's an iOS-style bottom sheet that springs up and can
 * be swiped down (from the grab handle / header) to dismiss.
 */
export default function Modal({ open, onClose, title, description, children, size = 'md', footer }) {
  const titleId = useId();
  const panelRef = useRef(null);
  const isPhone = useIsPhone();
  const dragControls = useDragControls();

  useEffect(() => {
    if (!open) return undefined;
    const previouslyFocused = document.activeElement;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    const t = setTimeout(() => {
      const target = panelRef.current?.querySelector('[data-autofocus], input:not([type=hidden]), select, textarea, button');
      target?.focus({ preventScroll: true });
    }, 0);
    return () => {
      clearTimeout(t);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, [open, onClose]);

  const width = { sm: 'sm:max-w-md', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl' }[size];
  const startDrag = (e) => isPhone && dragControls.start(e);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div key="modal" className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby={titleId}>
          <motion.div
            className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px]"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          />
          <motion.div
            ref={panelRef}
            className={`relative flex max-h-[92dvh] w-full flex-col rounded-t-[28px] bg-white shadow-2xl sm:rounded-2xl ${width}`}
            initial={isPhone ? { y: '100%' } : { opacity: 0, scale: 0.97, y: 8 }}
            animate={isPhone ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }}
            exit={isPhone ? { y: '100%' } : { opacity: 0, scale: 0.98, transition: { duration: 0.1 } }}
            transition={isPhone ? SHEET_SPRING : { duration: 0.16, ease: [0.32, 0.72, 0, 1] }}
            drag={isPhone ? 'y' : false}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => (info.offset.y > 110 || info.velocity.y > 650) && onClose()}
          >
            {/* Grab handle + header are the drag area on phones */}
            <div onPointerDown={startDrag} className="touch-none sm:touch-auto">
              <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden" aria-hidden="true" />
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6">
                <div>
                  <h2 id={titleId} className="text-base font-semibold text-slate-900">
                    {title}
                  </h2>
                  {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
                </div>
                <button type="button" className="icon-btn -mr-2" onClick={onClose} aria-label="Close dialog">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className={`overflow-y-auto overscroll-contain px-5 pt-5 sm:px-6 sm:pb-5 ${footer ? "pb-5" : "pb-[max(env(safe-area-inset-bottom),1.25rem)]"}`}>{children}</div>
            {footer && (
              <div className="flex justify-end gap-2 border-t border-slate-100 px-5 pb-[max(env(safe-area-inset-bottom),1rem)] pt-4 sm:px-6 sm:pb-4">{footer}</div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
