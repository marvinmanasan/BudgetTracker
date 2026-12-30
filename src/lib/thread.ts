import type { MonthlyLimit } from '../storage/budgets';
import type { SavingsContribution } from '../storage/savings';
import type { Bills } from '../types/bill';
import type { DayAmount, NoSpendDay } from '../types/daily';
import type { Ledger } from '../types/wallet';
import { billsInWindow } from './bills';
import type { BudgetPeriod } from './budget-periods';
import { limitOnDate } from './payday';
import { limitWindow, shiftLimitDate, type SpendingLimit } from './spending-limits';
import { validateDate } from './validation';

/** star: a finished day within budget, or a day marked as nothing spent. loose: a past day with nothing. open: today, with nothing yet. */
export type DayState = 'sewn' | 'star' | 'loose' | 'open' | 'blank';
export type ThreadDay = { date: string; state: DayState };
/** What the amount for a day comes from. */
export type DayBudget = { rules: SpendingLimit[]; periods: BudgetPeriod[]; monthlyLimits: readonly MonthlyLimit[]; bills: Bills; /** Finished days from before a bill or limit changed. */ keptAmounts?: readonly DayAmount[] };
/** Days with records, without today in it, so the same index stays right past midnight. */
export type ThreadIndex = {
  expenseDays: ReadonlySet<string>;
  /** Marked as nothing spent, without an expense. */
  noSpendDays: ReadonlySet<string>;
  /** Days whose spending fits the day's amount. A star once the day is over. */
  budgetDays: ReadonlySet<string>;
  /** Every recorded day. */
  sewnDays: ReadonlySet<string>;
  firstDay: string | null;
  /** Days recorded one after another, oldest first, as day numbers. */
  runs: readonly { start: number; end: number }[];
  /** What is left of the day's amount. Below zero once it is passed, null without a limit. */
  leftOn: (date: string) => number | null;
};

const dayNumber = (date: string) => Date.parse(date + 'T00:00:00Z') / 86400000;

/**
 * The amount for one day: the limit in use, without the bills listed on that day, shared evenly over the
 * limit's whole window. It stays the same all period, so a big day never makes the next ones harder. A finished
 * day keeps the amount it had when a bill or limit changes later.
 */
export function dayAmounts({ rules, periods, monthlyLimits, keptAmounts = [] }: Omit<DayBudget, 'bills'>, bills: ReturnType<typeof billsInWindow>) {
  const kept = new Map(keptAmounts.map(row => [row.date, row.amountCentavos]));
  const months = new Map(monthlyLimits.map(row => [row.month, row.limitCentavos]));
  return (date: string): number | null => {
    const own = kept.get(date);
    if (own !== undefined) return own;
    const limit = limitOnDate({ rules, periods, monthlyCentavos: months.get(date.slice(0, 7)) ?? null }, date);
    if (!limit) return null;
    const days = dayNumber(limit.endDate) - dayNumber(limit.startDate) + 1;
    return Math.max(0, Math.floor((limit.limitCentavos - bills.centavosOn(date, limit.startDate, limit.endDate)) / days));
  };
}

/** Goes through all records, so make it once per copy of them. The other functions only look days up. */
export function threadIndex(data: Pick<Ledger, 'transactions' | 'transfers'>, contributions: readonly Pick<SavingsContribution, 'date'>[], marked: readonly NoSpendDay[], budget?: DayBudget): ThreadIndex {
  const spent = new Map<string, number>(), noSpendDays = new Set<string>(), sewnDays = new Set<string>();
  const bills = billsInWindow(budget?.bills ?? { bills: [], months: [] }, data.transactions);
  for (const record of data.transactions) {
    sewnDays.add(record.date);
    // Paying a listed bill was planned, so it does not use up the day.
    if (record.type === 'expense') spent.set(record.date, (spent.get(record.date) ?? 0) + (bills.paying.has(record.id) ? 0 : record.amountCentavos));
  }
  // Starting balances and balance adjustments (data.changes) do not record a day.
  for (const transfer of data.transfers) sewnDays.add(transfer.date);
  for (const contribution of contributions) sewnDays.add(contribution.date);
  for (const { date } of marked) {
    if (spent.has(date)) continue;
    noSpendDays.add(date);
    sewnDays.add(date);
  }
  const amountOn = budget ? dayAmounts(budget, bills) : () => null;
  const leftOn = (date: string) => { const amount = amountOn(date); return amount === null ? null : amount - (spent.get(date) ?? 0); };
  const budgetDays = new Set([...spent.keys()].filter(date => (leftOn(date) ?? -1) >= 0));
  const dates = [...sewnDays].sort();
  const runs: { start: number; end: number }[] = [];
  for (const date of dates) {
    const day = dayNumber(date), last = runs[runs.length - 1];
    if (last?.end === day - 1) last.end = day;
    else runs.push({ start: day, end: day });
  }
  return { expenseDays: new Set(spent.keys()), noSpendDays, budgetDays, sewnDays, firstDay: dates[0] ?? null, runs, leftOn };
}

// Worked out once per copy of the records, for every screen, the patches and the month wrap. A copy
// is a new object only when its records changed, so comparing the objects is enough.
type ThreadSource = [data: Ledger, contributions: readonly Pick<SavingsContribution, 'date'>[], marked: readonly NoSpendDay[], rules: SpendingLimit[], periods: BudgetPeriod[], monthlyLimits: readonly MonthlyLimit[], bills: Bills, keptAmounts: readonly DayAmount[]];
let shared: { from: ThreadSource; index: ThreadIndex } | null = null;
export function sharedThreadIndex(...from: ThreadSource): ThreadIndex {
  if (!shared || shared.from.some((copy, at) => copy !== from[at])) {
    const [data, contributions, marked, rules, periods, monthlyLimits, bills, keptAmounts] = from;
    shared = { from, index: threadIndex(data, contributions, marked, { rules, periods, monthlyLimits, bills, keptAmounts }) };
  }
  return shared.index;
}

export function dayState(index: ThreadIndex, date: string, today: string): DayState {
  if (date > today) return 'blank';
  // Today's spending is not over yet, so its star waits for tomorrow.
  if (index.noSpendDays.has(date) || (date < today && index.budgetDays.has(date))) return 'star';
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
  const stars = days.filter(day => day.state === 'star').length;
  return {
    month, days, stars, noSpend: days.filter(day => index.noSpendDays.has(day.date) && day.state === 'star').length,
    offset: (new Date(first + 'T00:00:00Z').getUTCDay() + 6) % 7,
    sewn: days.filter(day => day.state === 'sewn').length + stars,
  };
}

const FREE_MISS_DAYS = 7;
/**
 * Recorded days in a row. One missed day in any seven is free: it is not counted and ends nothing. Two within
 * seven days end the streak, and filling one of them in repairs it. Today is no miss while it is still open.
 */
export function threadStreaks(index: ThreadIndex, today: string) {
  const now = dayNumber(today);
  let count = 0, sinceMiss = 0, longest = 0;
  let lastMiss: number | null = null, end: number | null = null;
  // After a second miss, the days since the first one still count: that miss is their free one.
  const miss = (day: number) => { if (lastMiss !== null && day - lastMiss < FREE_MISS_DAYS) count = sinceMiss; lastMiss = day; sinceMiss = 0; };
  for (const run of index.runs) {
    if (run.start > now) break;
    if (end !== null && run.start - end === 2) miss(end + 1);
    else { count = sinceMiss = 0; lastMiss = null; }
    end = Math.min(run.end, now);
    count += end - run.start + 1; sinceMiss += end - run.start + 1;
    longest = Math.max(longest, count);
  }
  if (end === now - 2) miss(now - 1);
  return { current: end === null || end < now - 2 ? 0 : count, longest };
}

/** What "Spent nothing" does on this day, or null when it is not offered. */
export function noSpendAction(index: ThreadIndex, date: string, today: string): 'mark' | 'unmark' | null {
  const state = dayState(index, date, today);
  if (state === 'blank' || index.expenseDays.has(date)) return null;
  return index.noSpendDays.has(date) ? 'unmark' : 'mark';
}
