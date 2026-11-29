import { useSyncExternalStore } from 'react';

/** Subscribes to a CSS media query, e.g. useMediaQuery('(max-width: 639px)'). */
export function useMediaQuery(query) {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia?.(query);
      mql?.addEventListener?.('change', onChange);
      return () => mql?.removeEventListener?.('change', onChange);
    },
    () => Boolean(window.matchMedia?.(query)?.matches),
    () => false,
  );
}

export const useIsPhone = () => useMediaQuery('(max-width: 639px)');
