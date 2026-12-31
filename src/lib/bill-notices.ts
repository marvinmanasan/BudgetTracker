import type { Bills } from '../types/bill';
import type { Transaction } from '../types/transaction';
import { billsIn } from './bills';
import { shiftMonth } from './display-date';
import { shiftLimitDate } from './spending-limits';

export type BillNotice = { id: number; date: string; title: string; text: string };
/** Far below Android's own limit for one app. */
const MAX_NOTICES = 60;

/**
 * What the phone says at 9 in the morning: the day before a bill is due, and on the day itself. Only unpaid
 * bills with their reminder on. No amounts, and with App Lock no names either.
 */
export function billNotices(saved: Bills, transactions: readonly Transaction[], today: string, locked: boolean): BillNotice[] {
  const month = today.slice(0, 7), days = new Map<string, string[]>();
  for (const { state, bill, dueDate } of billsIn(saved, transactions, shiftMonth(month, -1), shiftMonth(month, 2))) {
    if (state !== 'due' || !bill.remind) continue;
    for (const [date, when] of [[shiftLimitDate(dueDate, -1), 'tomorrow'], [dueDate, 'today']] as const) {
      if (date < today) continue;
      const key = `${date}/${when}`;
      days.set(key, [...days.get(key) ?? [], bill.name]);
    }
  }
  return [...days].sort(([a], [b]) => a.localeCompare(b)).slice(0, MAX_NOTICES).map(([key, names], id) => {
    const [date, when] = key.split('/'), one = names.length === 1;
    return { id, date, title: one ? `${locked ? 'A bill' : names[0]} is due ${when}` : `${names.length} bills are due ${when}`, text: one || locked ? 'Tap to open your bills.' : names.join(', ') };
  });
}
