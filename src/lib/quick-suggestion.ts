import type { QuickAdd } from '../types/daily';
import type { Transaction } from '../types/transaction';
import { MAX_QUICK_ADDS, QUICK_ADD_NAME_MAX_LENGTH } from './daily-records';
import { choiceKey } from './choices';

export type QuickSuggestion = { key: string; name: string; category: string; amountCentavos: number };

const TIMES = 3;
/** Dismissed suggestions that are remembered. Older ones may be asked again. */
export const MAX_SUGGESTIONS_SEEN = 30;

/**
 * An expense that was saved three times or more since `from` (same category, note and amount) and has no
 * quick add yet. The one saved most often comes first. categories: those that still exist.
 */
export function quickSuggestion({ transactions, chips, seen, categories, from }: {
  transactions: readonly Transaction[]; chips: readonly QuickAdd[]; seen: readonly string[]; categories: ReadonlySet<string>; from: string;
}): QuickSuggestion | null {
  if (chips.length >= MAX_QUICK_ADDS) return null;
  const names = new Set(chips.map(chip => choiceKey(chip.name))), closed = new Set(seen);
  const prices = new Set(chips.map(chip => `${chip.category}/${chip.amountCentavos}`));
  const counts = new Map<string, { times: number; suggestion: QuickSuggestion }>();
  let best: { times: number; suggestion: QuickSuggestion } | null = null;
  for (const row of transactions) {
    if (row.type !== 'expense' || row.date < from || !categories.has(row.category)) continue;
    const name = (row.note ?? '').trim() || row.category;
    if (name.length > QUICK_ADD_NAME_MAX_LENGTH || names.has(choiceKey(name)) || prices.has(`${row.category}/${row.amountCentavos}`)) continue;
    const key = [choiceKey(name), row.category, row.amountCentavos].join('/');
    if (closed.has(key)) continue;
    const entry = counts.get(key) ?? { times: 0, suggestion: { key, name, category: row.category, amountCentavos: row.amountCentavos } };
    entry.times++;
    counts.set(key, entry);
    if (entry.times >= TIMES && (!best || entry.times > best.times)) best = entry;
  }
  return best?.suggestion ?? null;
}
