import { useEffect } from 'react';
import toast, { Toaster, useToasterStore } from 'react-hot-toast';

const MAX_VISIBLE = 3;

/**
 * App-wide toasts that never pile on top of each other:
 * - stacked with a gap, newest on top
 * - duplicates (same type + message) collapse into one
 * - at most MAX_VISIBLE on screen; older ones are dismissed
 */
export default function ToastManager() {
  const { toasts } = useToasterStore();

  useEffect(() => {
    const seen = new Set();
    let shown = 0;
    // react-hot-toast keeps the newest toast first.
    for (const t of toasts) {
      if (!t.visible) continue;
      const key = `${t.type}:${typeof t.message === 'string' ? t.message : t.id}`;
      if (seen.has(key) || shown >= MAX_VISIBLE) {
        toast.dismiss(t.id);
      } else {
        seen.add(key);
        shown += 1;
      }
    }
  }, [toasts]);

  return (
    <Toaster
      position="top-right"
      gutter={10}
      containerStyle={{ top: 16, right: 16, left: 16 }}
      toastOptions={{
        duration: 3500,
        style: {
          maxWidth: 380,
          borderRadius: '14px',
          fontSize: '14px',
          padding: '10px 14px',
          color: '#0f172a',
          border: '1px solid #e2e8f0',
          boxShadow: '0 10px 30px rgb(15 23 42 / 0.12)',
        },
        success: { iconTheme: { primary: '#144a3f', secondary: '#fff' } },
        error: { duration: 5000 },
      }}
    />
  );
}
