import { groupedInput } from './editing';
import { displayDate } from './display-date';
import { billsIn, type DueBill } from './bills';
import { choiceKey } from './choices';
import type { Bills } from '../types/bill';
import type { Transaction } from '../types/transaction';
import { localDate, validateCentavos, validateDate } from './validation';

/** What Add Expense and Add Income may start with, as typed into the form. Nothing here is saved by itself. */
export type EntryStart = { type: Transaction['type']; amount?: string; category?: string; note?: string; date?: string; walletId?: string; /** A record this one is a copy of. */ copyOf?: { category: string; date: string }; /** The bill this expense pays. */ bill?: DueBill };
export type EntryParams = Partial<Record<'type' | 'amount' | 'category' | 'note' | 'date' | 'bill' | 'month' | 'copy', string | string[]>>;

const LONGEST_CATEGORY = 80, LONGEST_NOTE = 500;

function accepted(check: () => void): boolean {
  try { check(); return true; } catch { return false; }
}

/**
 * Reads the values another screen passes in the link: `amount` in centavos, `date` as YYYY-MM-DD (today or
 * earlier), `category` and `note`. A value that does not fit is left out, and the form starts as usual.
 * `known` are the categories that exist now, or null while they are not read yet.
 * `bill` with its `month`, or `copy` with a record's id, fill in everything from the saved records instead.
 */
export function entryStart(params: EntryParams, known: readonly string[] | null, today = localDate(), records: { bills: Bills | null; transactions: readonly Transaction[] } = { bills: null, transactions: [] }): EntryStart {
  const { bill: billId, month, copy } = params, { bills, transactions } = records;
  if (typeof billId === 'string' && typeof month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) && bills) {
    const due = billsIn(bills, transactions, month, month).find(row => row.bill.id === billId && row.state === 'due');
    if (due) return { ...typedStart({ type: 'expense', amount: String(due.bill.amountCentavos), category: due.bill.category, note: due.bill.name }, known, today), walletId: due.bill.walletId ?? undefined, bill: due };
  }
  const original = typeof copy === 'string' ? transactions.find(record => record.id === copy) : undefined;
  if (original) return {
    // Saved records may have retired categories and notes longer than a link allows.
    type: original.type, amount: groupedInput(original.amountCentavos), category: original.category,
    ...(original.note && { note: original.note }),
    walletId: original.walletId ?? undefined, copyOf: { category: original.category, date: original.date },
  };
  return typedStart(params, known, today);
}

function typedStart(params: EntryParams, known: readonly string[] | null, today = localDate()): EntryStart {
  const start: EntryStart = { type: params.type === 'income' ? 'income' : 'expense' };
  const { amount, date } = params;
  if (typeof amount === 'string' && /^\d+$/.test(amount) && accepted(() => validateCentavos(Number(amount), true))) start.amount = groupedInput(Number(amount));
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
