import { useMemo } from 'react';
import { categoryService } from '../services';
import { useAsync } from './useAsync';

/** Generic catch-all categories ("Other", "Other Income") always go last. */
export const isCatchAll = (c) => /^other( income)?$/i.test(String(c?.name ?? '').trim());
export const isOtherCategory = (c) => /^other$/i.test(String(c?.name ?? '').trim());

function sortCategories(list) {
  return [...list].sort((a, b) => Number(isCatchAll(a)) - Number(isCatchAll(b)) || a.name.localeCompare(b.name));
}

/** Loads all categories (system + custom) visible to the user. */
export function useCategories() {
  const state = useAsync(() => categoryService.list(), []);
  const categories = useMemo(() => sortCategories(state.data ?? []), [state.data]);
  const byType = useMemo(
    () => ({
      expense: categories.filter((c) => c.type === 'expense'),
      income: categories.filter((c) => c.type === 'income'),
    }),
    [categories],
  );
  return { ...state, categories, byType };
}
