import { useCallback, useMemo } from 'react';
import { categorySymbol } from '../lib/category-icons';
import { choicesResource } from './use-choices';
import { useSharedResource } from './shared-data';

/**
 * Custom categories' chosen icons (lower-cased name → icon id), from the shared choices copy
 * (refreshed whenever the screen gains focus). Returns `symbolFor(name)` for any category:
 * preset icon, chosen icon, or the tag. A failed read falls back to the tag icon silently:
 * icons are decoration, never data.
 */
export function useCategoryIcons() {
  const { data: expense } = useSharedResource(choicesResource('expense'));
  const { data: income } = useSharedResource(choicesResource('income'));
  const icons = useMemo<ReadonlyMap<string, string | null>>(() =>
    new Map([...(expense ?? []), ...(income ?? [])].map(choice => [choice.name.trim().toLowerCase(), choice.icon ?? null])), [expense, income]);
  const symbolFor = useCallback((name: string) => categorySymbol(name, icons), [icons]);
  return { icons, symbolFor };
}
