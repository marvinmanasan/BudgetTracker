import type { SavingsContribution } from '../storage/savings';
import type { Ledger } from '../types/wallet';
import { shortPesos, sumSavings } from './alkansya';
import { monthName, readableDateRange, shiftMonth } from './display-date';
import { percentLabel } from './money';
import { limitWindow, shiftLimitDate } from './spending-limits';
import { spendingStatistics } from './spending-statistics';

export type WrapInput = {
  /** YYYY-MM */
  month: string; data: Ledger; contributions: SavingsContribution[];
  /** From the thread and the patches. newPatches are the names to print. */
  daysSewn: number; /** Days with a star. */ starDays: number; newPatches: readonly string[];
};
export type WrapWeek = { startDate: string; endDate: string; amountCentavos: number };
export type WrapLine = { id: 'kept' | 'category' | 'week' | 'savings' | 'sewn' | 'stars' | 'patches'; label: string; value: string };

const HIDDEN_AMOUNT = '₱••••';

// Monday to Sunday with all seven days in the month. A week without an expense was probably not recorded, so it is never called cheap.
function cheapestFullWeek(data: Ledger, start: string, end: string): WrapWeek | null {
  const weekStarts = new Map<string, string>(), totals = new Map<string, number>();
  for (let date = start; date <= end; date = shiftLimitDate(date, 1)) {
    const week = limitWindow('Weekly', date);
    if (week.startDate >= start && week.endDate <= end) weekStarts.set(date, week.startDate);
  }
  for (const record of data.transactions) {
    const week = record.type === 'expense' ? weekStarts.get(record.date) : undefined;
    if (week) totals.set(week, (totals.get(week) ?? 0) + record.amountCentavos);
  }
  let best: WrapWeek | null = null;
  for (const startDate of new Set(weekStarts.values())) {
    const amountCentavos = totals.get(startDate);
    if (amountCentavos !== undefined && (!best || amountCentavos < best.amountCentavos)) best = { startDate, endDate: shiftLimitDate(startDate, 6), amountCentavos };
  }
  return best;
}

export function monthWrap({ month, data, contributions, daysSewn, starDays, newPatches }: WrapInput) {
  const spending = spendingStatistics(data, month + '-01', 'month');
  const { incomeCentavos, totalCentavos: expenseCentavos } = spending;
  return {
    month, title: monthName(month), days: Number(spending.end.slice(8)),
    kept: incomeCentavos ? { incomeCentavos, expenseCentavos, keptCentavos: incomeCentavos - expenseCentavos } : null,
    topCategory: spending.categories[0] ?? null,
    cheapestWeek: cheapestFullWeek(data, spending.start, spending.end),
    savedCentavos: sumSavings(contributions.filter(record => record.date.startsWith(month + '-'))),
    daysSewn, starDays, newPatches,
  };
}
export type MonthWrap = ReturnType<typeof monthWrap>;

/** The printed lines, for the screen and the picture alike. While hidden, no line holds an amount. */
export function wrapLines(wrap: MonthWrap, hidden: boolean): WrapLine[] {
  const money = (centavos: number) => hidden ? HIDDEN_AMOUNT : shortPesos(centavos);
  const { kept, topCategory, cheapestWeek } = wrap;
  const lines: WrapLine[] = [];
  if (kept && kept.keptCentavos < 0) {
    lines.push({ id: 'kept', label: '', value: hidden ? 'You spent more than came in.' : `You spent ${money(-kept.keptCentavos)} more than came in.` });
  } else if (kept) {
    lines.push({ id: 'kept', label: 'You kept', value: hidden ? percentLabel(kept.keptCentavos, kept.incomeCentavos) : money(kept.keptCentavos) });
  }
  if (topCategory) lines.push({ id: 'category', label: 'Top category', value: `${topCategory.category}, ${money(topCategory.amountCentavos)}` });
  if (cheapestWeek) {
    // The title already names the year.
    const range = readableDateRange(cheapestWeek.startDate, cheapestWeek.endDate).replace(/, \d{4}$/, '');
    lines.push({ id: 'week', label: 'Cheapest full week', value: `${range}, ${money(cheapestWeek.amountCentavos)}` });
  }
  if (wrap.savedCentavos) lines.push({ id: 'savings', label: 'Savings', value: money(wrap.savedCentavos) });
  if (wrap.daysSewn) lines.push({ id: 'sewn', label: 'Days recorded', value: `${wrap.daysSewn} of ${wrap.days}` });
  if (wrap.starDays) lines.push({ id: 'stars', label: 'Days within budget', value: String(wrap.starDays) });
  if (wrap.newPatches.length) lines.push({ id: 'patches', label: 'New patches', value: wrap.newPatches.join(', ') });
  return lines;
}

/** Finished months with at least one record, newest first. Starting balances and adjustments alone make no wrap. */
export function wrapMonths({ data, contributions, noSpendDays = [], today }: {
  data: Ledger; contributions: SavingsContribution[]; noSpendDays?: readonly { date: string }[]; today: string;
}): string[] {
  const current = today.slice(0, 7), months = new Set<string>();
  for (const records of [data.transactions, data.transfers, contributions, noSpendDays]) {
    for (const { date } of records) months.add(date.slice(0, 7));
  }
  return [...months].filter(month => month < current).sort().reverse();
}

/** Last month, until its wrap was opened once. Older months can be opened, but are never announced. */
export function readyWrap(months: string[], today: string, lastWrapOpened: string | null): string | null {
  const last = shiftMonth(today.slice(0, 7), -1);
  return months.includes(last) && (!lastWrapOpened || lastWrapOpened < last) ? last : null;
}

/** The value to keep after opening a month. Going back to an earlier one does not make a later one ready again. */
export function openedWrap(lastWrapOpened: string | null, month: string): string {
  return lastWrapOpened && lastWrapOpened > month ? lastWrapOpened : month;
}

export function wrapShortcutText(months: string[], today: string, lastWrapOpened: string | null): string {
  const thisMonth = today.slice(0, 7);
  if (!months.length) return `First wrap on ${monthName(shiftMonth(thisMonth, 1)).split(' ')[0]} 1`;
  const month = months[0], sameYear = month.slice(0, 4) === shiftMonth(thisMonth, -1).slice(0, 4);
  const name = `${sameYear ? monthName(month).split(' ')[0] : monthName(month)} wrap`;
  return readyWrap(months, today, lastWrapOpened) ? `${name}, ready to open` : name;
}
