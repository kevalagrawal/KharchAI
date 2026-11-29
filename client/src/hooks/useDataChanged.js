import { useEffect, useRef } from 'react';

// App-wide "financial data changed" signal, so a transaction added from the
// mobile action menu refreshes whichever page is open.
const EVENT = 'kharch:data-changed';

export function emitDataChanged() {
  window.dispatchEvent(new Event(EVENT));
}

export function useOnDataChanged(callback) {
  const ref = useRef(callback);
  useEffect(() => {
    ref.current = callback;
  });
  useEffect(() => {
    const handler = () => ref.current?.();
    window.addEventListener(EVENT, handler);
    return () => window.removeEventListener(EVENT, handler);
  }, []);
}
