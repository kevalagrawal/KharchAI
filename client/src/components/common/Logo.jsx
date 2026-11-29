import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

const CURRENCIES = ['₹', '$', '€', '£', '¥', '₩', '₺', '฿', '₦', '₱'];
const HALF_TURN_MS = 3000; // time for the symbol to come round again

/** A currency symbol drawn as SVG so it scales with its box (no background). */
function CurrencyGlyph({ symbol, inverted }) {
  const gid = useId();
  return (
    <svg viewBox="0 0 40 40" className="h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={inverted ? '#ffffff' : '#2f7a68'} />
          <stop offset="1" stopColor={inverted ? '#9be3c4' : '#0b2c26'} />
        </linearGradient>
      </defs>
      <text
        x="20"
        y="21"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="36"
        fontWeight="800"
        fill={`url(#${gid})`}
        fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
      >
        {symbol}
      </text>
    </svg>
  );
}

/** Static KharchAI mark: the rupee symbol, no box. */
export function LogoMark({ className = 'h-9 w-9', inverted = false }) {
  return (
    <span className={`inline-block shrink-0 ${className}`} role="img" aria-label="KharchAI">
      <CurrencyGlyph symbol="₹" inverted={inverted} />
    </span>
  );
}

/**
 * Animated KharchAI mark: a currency symbol spinning like a globe on its
 * vertical axis. Each time it comes round, the next currency appears — the
 * swap happens while the symbol is edge-on (invisible), so nothing "jumps".
 * Static for users who prefer reduced motion.
 */
export function SpinningLogoMark({ className = 'h-9 w-9', inverted = false }) {
  const spinRef = useRef(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return undefined;
    let raf;
    let lastTurn = -1;
    const start = performance.now();
    const tick = (now) => {
      const deg = ((now - start) / HALF_TURN_MS) * 180;
      const turn = Math.floor((deg + 90) / 180); // increments each time the symbol is edge-on
      const local = ((deg + 90) % 180) - 90; // -90..90: always the front face
      if (spinRef.current) spinRef.current.style.transform = `rotateY(${local}deg)`;
      if (turn !== lastTurn) {
        lastTurn = turn;
        setIndex(turn % CURRENCIES.length);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <span className={`inline-block shrink-0 ${className}`} style={{ perspective: '160px' }} role="img" aria-label="KharchAI">
      <span ref={spinRef} className="block h-full w-full will-change-transform">
        <CurrencyGlyph symbol={CURRENCIES[index]} inverted={inverted} />
      </span>
    </span>
  );
}

export function Wordmark({ inverted = false, className = 'text-[19px]' }) {
  return (
    <span className={`font-extrabold leading-none tracking-[-0.02em] ${inverted ? 'text-white' : 'text-slate-900'} ${className}`}>
      Kharch<span className={inverted ? 'text-[#9be3c4]' : 'text-brand-600'}>AI</span>
    </span>
  );
}

export default function Logo({ to = '/', compact = false, inverted = false, animated = true }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40" aria-label="KharchAI home">
      {animated ? <SpinningLogoMark inverted={inverted} /> : <LogoMark inverted={inverted} />}
      {!compact && <Wordmark inverted={inverted} />}
    </Link>
  );
}
