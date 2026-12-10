import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { getChoices } from '../storage/choices';
import { categorySymbol } from '../lib/category-icons';

/**
 * Custom categories' chosen icons (lower-cased name → icon id), reloaded whenever the screen
 * gains focus. Returns `symbolFor(name)` for any category: preset icon, chosen icon, or the tag.
 * A failed read falls back to the tag icon silently: icons are decoration, never data.
 */
export function useCategoryIcons() {
  const [icons, setIcons] = useState<ReadonlyMap<string, string | null>>(new Map());
  useFocusEffect(useCallback(() => {
    let active = true;
    void Promise.all([getChoices('expense'), getChoices('income')])
      .then(([expense, income]) => {
        if (!active) return;
        setIcons(new Map([...expense, ...income].map(choice => [choice.name.trim().toLowerCase(), choice.icon ?? null])));
      })
      .catch(() => {});
    return () => { active = false; };
  }, []));
  const symbolFor = useCallback((name: string) => categorySymbol(name, icons), [icons]);
  return { icons, symbolFor };
}
