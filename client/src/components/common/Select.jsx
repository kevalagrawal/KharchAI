import { Check, ChevronDown } from 'lucide-react';
import { forwardRef, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Styled, accessible dropdown used everywhere instead of native <select>.
 * - Keyboard: ↑/↓/Home/End to move, Enter/Space to pick, Esc/Tab to close
 * - Rendered in a portal with fixed positioning so it is never clipped by
 *   modals or scroll containers; flips upward when there's no room below.
 *
 * options: [{ value, label, color?, hint? }]
 */
const Select = forwardRef(function Select(
  { id, value, onChange, onBlur, options = [], placeholder = 'Select…', disabled = false, invalid = false, variant = 'field', className = '', menuWidth, ...aria },
  ref,
) {
  const autoId = useId();
  const buttonId = id ?? `select-${autoId}`;
  const listId = `${buttonId}-list`;
  const buttonRef = useRef(null);
  const listRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [pos, setPos] = useState(null);

  const selectedIndex = options.findIndex((o) => String(o.value) === String(value ?? ''));
  const selected = options[selectedIndex];

  const setRefs = (node) => {
    buttonRef.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  };

  const place = useCallback(() => {
    const r = buttonRef.current?.getBoundingClientRect();
    if (!r) return;
    const desired = Math.min(288, options.length * 40 + 12);
    const below = window.innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const up = below < desired && above > below;
    setPos({
      left: Math.min(r.left, window.innerWidth - Math.max(menuWidth ?? r.width, 180) - 8),
      width: Math.max(menuWidth ?? r.width, 180),
      maxHeight: Math.max(120, Math.min(288, up ? above : below)),
      ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }),
    });
  }, [options.length, menuWidth]);

  const openMenu = () => {
    if (disabled) return;
    setActive(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(true);
  };
  const close = (refocus = true) => {
    setOpen(false);
    onBlur?.();
    if (refocus) buttonRef.current?.focus();
  };
  const pick = (opt) => {
    onChange?.(opt.value);
    close();
  };

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!buttonRef.current?.contains(e.target) && !listRef.current?.contains(e.target)) close(false);
    };
    const onMove = () => place();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- close is stable enough for listeners
  }, [open, place]);

  // Keep the active option in view
  useEffect(() => {
    if (open && active >= 0) listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView?.({ block: 'nearest' });
  }, [open, active]);

  function onKeyDown(e) {
    if (disabled) return;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        openMenu();
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(options.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActive(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActive(options.length - 1);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (options[active]) pick(options[active]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'Tab') {
      close(false);
    }
  }

  const base =
    variant === 'pill'
      ? 'h-10 rounded-full border border-slate-300 bg-white pl-4 pr-3 text-sm font-medium text-slate-700 shadow-sm hover:border-slate-400'
      : `input flex items-center pr-3 text-left ${invalid ? 'input-error' : ''}`;

  return (
    <>
      <button
        ref={setRefs}
        id={buttonId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={onKeyDown}
        className={`flex w-full items-center gap-2 transition focus:outline-none focus-visible:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500/20 disabled:cursor-not-allowed disabled:opacity-60 ${
          open ? 'border-brand-500 ring-2 ring-brand-500/20' : ''
        } ${base} ${className}`}
        {...aria}
      >
        {selected?.color && <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: selected.color }} aria-hidden="true" />}
        <span className={`min-w-0 flex-1 truncate ${selected ? '' : 'text-slate-400'}`}>{selected ? selected.label : placeholder}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open &&
        pos &&
        createPortal(
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-labelledby={buttonId}
            tabIndex={-1}
            className="fixed z-[70] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/10"
            style={pos}
          >
            {options.length === 0 && <li className="px-3 py-2 text-sm text-slate-400">No options</li>}
            {options.map((opt, i) => {
              const isSelected = i === selectedIndex;
              return (
                <li
                  key={String(opt.value)}
                  id={`${listId}-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(opt)}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                    i === active ? 'bg-brand-50 text-brand-900' : 'text-slate-700'
                  } ${isSelected ? 'font-semibold' : ''}`}
                >
                  {opt.color && <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: opt.color }} aria-hidden="true" />}
                  <span className="min-w-0 flex-1 truncate">{opt.label}</span>
                  {opt.hint && <span className="shrink-0 text-xs text-slate-400">{opt.hint}</span>}
                  {isSelected && <Check className="h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />}
                </li>
              );
            })}
          </ul>,
          document.body,
        )}
    </>
  );
});

export default Select;
