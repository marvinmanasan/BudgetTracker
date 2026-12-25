import { centavosInput } from './editing';
import { displayDate } from './display-date';
import { choiceKey } from './choices';
import type { Transaction } from '../types/transaction';
import { localDate, validateCentavos, validateDate } from './validation';

/** What Add Expense and Add Income may start with, as typed into the form. Nothing here is saved by itself. */
export type EntryStart = { type: Transaction['type']; amount?: string; category?: string; note?: string; date?: string };
export type EntryParams = Partial<Record<'type' | 'amount' | 'category' | 'note' | 'date', string | string[]>>;

const LONGEST_CATEGORY = 80, LONGEST_NOTE = 500;

function accepted(check: () => void): boolean {
  try { check(); return true; } catch { return false; }
}

/**
 * Reads the values another screen passes in the link: `amount` in centavos, `date` as YYYY-MM-DD (today or
 * earlier), `category` and `note`. A value that does not fit is left out, and the form starts as usual.
 * `known` are the categories that exist now, or null while they are not read yet.
 */
export function entryStart(params: EntryParams, known: readonly string[] | null, today = localDate()): EntryStart {
  const start: EntryStart = { type: params.type === 'income' ? 'income' : 'expense' };
  const { amount, date } = params;
  if (typeof amount === 'string' && /^\d+$/.test(amount) && accepted(() => validateCentavos(Number(amount), true))) start.amount = centavosInput(Number(amount));
  if (typeof date === 'string' && date <= today && accepted(() => validateDate(date))) start.date = displayDate(date);
  const category = typeof params.category === 'string' ? params.category.trim() : '';
  if (category && category.length <= LONGEST_CATEGORY && choiceKey(category) !== 'everything else') {
    const saved = known ? known.find(name => choiceKey(name) === choiceKey(category)) : category;
    if (saved) start.category = saved;
  }
  const note = typeof params.note === 'string' ? params.note.trim() : '';
  if (note && note.length <= LONGEST_NOTE) start.note = note;
  return start;
}
