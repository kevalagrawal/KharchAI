import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { forwardRef, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DayPicker } from 'react-day-picker';
import { useIsPhone } from '../../hooks/useMediaQuery';
import { parseDateString, toDateString, todayString } from '../../utils/dateRanges';
import { formatDate } from '../../utils/format';

const SHEET_SPRING = { type: 'spring', stiffness: 420, damping: 38, mass: 0.8 };

/** Calendar styling (react-day-picker classNames), matched to the app. */
const CALENDAR_CLASSES = {
  root: 'relative select-none',
  months: 'flex flex-col',
  month: 'space-y-3',
  month_caption: 'flex h-9 items-center justify-center px-10',
  caption_label: 'text-sm font-bold text-slate-900',
  nav: 'absolute inset-x-0 top-0 flex h-9 items-center justify-between',
  button_previous:
    'flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 disabled:opacity-30',
  button_next: 'flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 disabled:opacity-30',
  month_grid: 'w-full border-collapse',
  weekdays: 'flex',
  weekday: 'flex-1 pb-1 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-400',
  week: 'mt-1 flex',
  day: 'flex flex-1 items-center justify-center p-0.5',
  day_button:
    'flex h-10 w-10 items-center justify-center rounded-full text-sm font-medium text-slate-700 transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 sm:h-9 sm:w-9',
  selected: '[&>button]:!bg-brand-800 [&>button]:!text-white [&>button]:shadow-sm',
  today: '[&>button]:font-bold [&>button]:text-brand-700 [&>button]:ring-1 [&>button]:ring-brand-200',
  outside: '[&>button]:text-slate-300',
  disabled: '[&>button]:cursor-not-allowed [&>button]:text-slate-300 [&>button]:hover:bg-transparent',
};

function Chevron({ orientation }) {
  return orientation === 'left' ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />;
}

/**
 * Calendar date picker. Value is a 'YYYY-MM-DD' string.
 * Desktop: dropdown below the field. Phones: iOS-style bottom sheet
 * (swipe down to dismiss).
 */
const DatePicker = forwardRef(function DatePicker(
  { id, value, onChange, onBlur, min, max, placeholder = 'Select date', invalid = false, clearable = false, variant = 'field', title = 'Choose a date', className = '', ...aria },
  ref,
) {
  const autoId = useId();
  const buttonId = id ?? `date-${autoId}`;
  const isPhone = useIsPhone();
  const buttonRef = useRef(null);
  const panelRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);

  const selected = value ? parseDateString(value) : undefined;
  const disabled = [min && { before: parseDateString(min) }, max && { after: parseDateString(max) }].filter(Boolean);
  const today = todayString();
  const todayAllowed = (!min || today >= min) && (!max || today <= max);

  const setRefs = (node) => {
    buttonRef.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  };

  const place = useCallback(() => {
    const r = buttonRef.current?.getBoundingClientRect();
    if (!r) return;
    const width = 316;
    const height = 380;
    const below = window.innerHeight - r.bottom - 12;
    const up = below < height && r.top > below;
    setPos({
      left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)),
      width,
      ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }),
    });
  }, []);

  const close = useCallback(
    (refocus = true) => {
      setOpen(false);
      onBlur?.();
      if (refocus) buttonRef.current?.focus();
    },
    [onBlur],
  );

  const pick = (date) => {
    if (!date) return;
    onChange?.(toDateString(date));
    close();
  };

  useLayoutEffect(() => {
    if (open && !isPhone) place();
  }, [open, isPhone, place]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && close();
    const onDown = (e) => {
      if (!isPhone && !buttonRef.current?.contains(e.target) && !panelRef.current?.contains(e.target)) close(false);
    };
    const onMove = () => !isPhone && place();
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
  }, [open, isPhone, place, close]);

  const calendar = (
    <>
      <DayPicker
        mode="single"
        selected={selected}
        onSelect={pick}
        defaultMonth={selected ?? (max && today > max ? parseDateString(max) : undefined)}
        disabled={disabled}
        weekStartsOn={1}
        showOutsideDays
        fixedWeeks
        classNames={CALENDAR_CLASSES}
        components={{ Chevron }}
      />
      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
        {clearable && value ? (
          <button type="button" onClick={() => { onChange?.(''); close(); }} className="rounded-full px-3 py-1.5 text-sm font-medium text-slate-500 hover:bg-slate-100">
            Clear
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          disabled={!todayAllowed}
          onClick={() => pick(parseDateString(today))}
          className="rounded-full bg-brand-50 px-4 py-1.5 text-sm font-semibold text-brand-800 transition hover:bg-brand-100 disabled:opacity-40"
        >
          Today
        </button>
      </div>
    </>
  );

  const fieldClass =
    variant === 'pill'
      ? 'h-10 rounded-full border border-slate-300 bg-white px-3.5 text-sm text-slate-700 shadow-sm hover:border-slate-400'
      : `input ${invalid ? 'input-error' : ''}`;

  return (
    <>
      <button
        ref={setRefs}
        id={buttonId}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={invalid || undefined}
        onClick={() => (open ? close() : setOpen(true))}
        className={`flex w-full min-w-0 items-center gap-2 text-left transition focus:outline-none focus-visible:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500/20 ${fieldClass} ${className}`}
        {...aria}
      >
        <CalendarDays className="h-4 w-4 shrink-0 text-slate-400" />
        <span className={`min-w-0 flex-1 truncate ${value ? '' : 'text-slate-400'}`}>{value ? formatDate(value) : placeholder}</span>
        {clearable && value && (
          <span
            role="button"
            tabIndex={-1}
            aria-label="Clear date"
            onClick={(e) => {
              e.stopPropagation();
              onChange?.('');
            }}
            className="-mr-1 rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-3.5 w-3.5" />
          </span>
        )}
      </button>

      {createPortal(
        <AnimatePresence>
          {open &&
            (isPhone ? (
              <div key="sheet" className="fixed inset-0 z-[80]">
                <motion.div
                  className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px]"
                  onClick={() => close()}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                />
                <motion.div
                  ref={panelRef}
                  role="dialog"
                  aria-label={title}
                  className="absolute inset-x-0 bottom-0 rounded-t-[28px] bg-white px-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] pt-2 shadow-2xl"
                  initial={{ y: '100%' }}
                  animate={{ y: 0 }}
                  exit={{ y: '100%' }}
                  transition={SHEET_SPRING}
                  drag="y"
                  dragConstraints={{ top: 0, bottom: 0 }}
                  dragElastic={{ top: 0, bottom: 0.6 }}
                  onDragEnd={(_, info) => (info.offset.y > 90 || info.velocity.y > 600) && close()}
                >
                  <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300" aria-hidden="true" />
                  <p className="mb-3 text-center text-sm font-semibold text-slate-500">{title}</p>
                  {calendar}
                </motion.div>
              </div>
            ) : (
              pos && (
                <motion.div
                  key="popover"
                  ref={panelRef}
                  role="dialog"
                  aria-label={title}
                  className="fixed z-[80] rounded-2xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-900/10"
                  style={pos}
                  initial={{ opacity: 0, scale: 0.97, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.08 } }}
                  transition={{ duration: 0.14, ease: [0.32, 0.72, 0, 1] }}
                >
                  {calendar}
                </motion.div>
              )
            ))}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
});

export default DatePicker;
