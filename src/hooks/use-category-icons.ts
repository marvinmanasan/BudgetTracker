import { useCallback, useMemo } from 'react';
import { categorySymbol } from '../lib/category-icons';
import { categoryRenames } from '../lib/choices';
import { choicesResource } from './use-choices';
import { useSharedResource } from './shared-data';

/**
 * Custom categories' chosen icons (lower-cased name → icon id), from the shared choices copy
 * (refreshed whenever the screen gains focus). Returns `symbolFor(name)` for any category:
 * preset icon, chosen icon, or the tag. A failed read falls back to the tag icon silently:
 * icons are decoration, never data.
 * `renames` maps an expense category's earlier names to its current one, for limits.
 */
export function useCategoryIcons() {
  const { data: expense } = useSharedResource(choicesResource('expense'));
  const { data: income } = useSharedResource(choicesResource('income'));
  const icons = useMemo<ReadonlyMap<string, string | null>>(() =>
    // A name used in both lists: the choice without an icon comes first, so it never hides the other's.
    new Map([...(expense ?? []), ...(income ?? [])].sort((a, b) => Number(!!a.icon) - Number(!!b.icon))
      .map(choice => [choice.name.trim().toLowerCase(), choice.icon ?? null])), [expense, income]);
  const symbolFor = useCallback((name: string) => categorySymbol(name, icons), [icons]);
  const renames = useMemo(() => categoryRenames(expense ?? []), [expense]);
  return { icons, symbolFor, renames };
}
