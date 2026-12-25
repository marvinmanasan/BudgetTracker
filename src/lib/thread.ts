import type { SavingsContribution } from '../storage/savings';
import type { NoSpendDay } from '../types/daily';
import type { Ledger } from '../types/wallet';
import { limitWindow, shiftLimitDate } from './spending-limits';
import { validateDate } from './validation';

/** star: marked as ₱0. loose: a past day with nothing. open: today, with nothing yet. */
export type DayState = 'sewn' | 'star' | 'loose' | 'open' | 'blank';
export type ThreadDay = { date: string; state: DayState };
/** Days with records, without today in it, so the same index stays right past midnight. */
export type ThreadIndex = {
  expenseDays: ReadonlySet<string>;
  /** Marked days without an expense. */
  starDays: ReadonlySet<string>;
  /** Every sewn day, stars included. */
  sewnDays: ReadonlySet<string>;
  firstDay: string | null;
  /** Days sewn one after another, oldest first, as day numbers. */
  runs: readonly { start: number; end: number }[];
};

const dayNumber = (date: string) => Date.parse(date + 'T00:00:00Z') / 86400000;

/** Goes through all records, so make it once per copy of them. The other functions only look days up. */
export function threadIndex(data: Pick<Ledger, 'transactions' | 'transfers'>, contributions: readonly Pick<SavingsContribution, 'date'>[], noSpendDays: readonly NoSpendDay[]): ThreadIndex {
  const expenseDays = new Set<string>(), starDays = new Set<string>(), sewnDays = new Set<string>();
  for (const record of data.transactions) {
    sewnDays.add(record.date);
    if (record.type === 'expense') expenseDays.add(record.date);
  }
  // Starting balances and balance adjustments (data.changes) do not sew a day.
  for (const transfer of data.transfers) sewnDays.add(transfer.date);
  for (const contribution of contributions) sewnDays.add(contribution.date);
  for (const { date } of noSpendDays) {
    if (expenseDays.has(date)) continue;
    starDays.add(date);
    sewnDays.add(date);
  }
  const dates = [...sewnDays].sort();
  const runs: { start: number; end: number }[] = [];
  for (const date of dates) {
    const day = dayNumber(date), last = runs[runs.length - 1];
    if (last?.end === day - 1) last.end = day;
    else runs.push({ start: day, end: day });
  }
  return { expenseDays, starDays, sewnDays, firstDay: dates[0] ?? null, runs };
}

// Worked out once per copy of the records, for every screen, the patches and the month wrap. A copy
// is a new object only when its records changed, so comparing the objects is enough.
type ThreadSource = Parameters<typeof threadIndex>;
let shared: { from: ThreadSource; index: ThreadIndex } | null = null;
export function sharedThreadIndex(...from: ThreadSource): ThreadIndex {
  if (!shared || shared.from.some((copy, at) => copy !== from[at])) shared = { from, index: threadIndex(...from) };
  return shared.index;
}

export function dayState(index: ThreadIndex, date: string, today: string): DayState {
  if (date > today) return 'blank';
  if (index.starDays.has(date)) return 'star';
  if (index.sewnDays.has(date)) return 'sewn';
  if (date === today) return 'open';
  return index.firstDay === null || date < index.firstDay ? 'blank' : 'loose';
}

/** Oldest first, today last. */
export function lastSevenDays(index: ThreadIndex, today: string): ThreadDay[] {
  return [-6, -5, -4, -3, -2, -1, 0].map(days => {
    const date = shiftLimitDate(today, days);
    return { date, state: dayState(index, date, today) };
  });
}

/** `month` is YYYY-MM. `offset` is the number of empty places before day 1, with weeks starting on Monday. */
export function monthThread(index: ThreadIndex, month: string, today: string) {
  const first = month + '-01';
  validateDate(first);
  const length = Number(limitWindow('Monthly', first).endDate.slice(8));
  const days = Array.from({ length }, (_, i): ThreadDay => {
    const date = `${month}-${String(i + 1).padStart(2, '0')}`;
    return { date, state: dayState(index, date, today) };
  });
  const noSpend = days.filter(day => day.state === 'star').length;
  return {
    month, days, noSpend,
    offset: (new Date(first + 'T00:00:00Z').getUTCDay() + 6) % 7,
    sewn: days.filter(day => day.state === 'sewn').length + noSpend,
  };
}

/** Days sewn in a row. Today does not break the current streak while it is still open. */
export function threadStreaks(index: ThreadIndex, today: string) {
  const now = dayNumber(today);
  let current = 0, longest = 0;
  for (const run of index.runs) {
    if (run.start > now) break;
    const end = Math.min(run.end, now), length = end - run.start + 1;
    longest = Math.max(longest, length);
    if (end >= now - 1) current = length;
  }
  return { current, longest };
}

/** What the ₱0 choice does on this day, or null when it is not offered. */
export function noSpendAction(index: ThreadIndex, date: string, today: string): 'mark' | 'unmark' | null {
  const state = dayState(index, date, today);
  if (state === 'blank' || index.expenseDays.has(date)) return null;
  return state === 'star' ? 'unmark' : 'mark';
}
