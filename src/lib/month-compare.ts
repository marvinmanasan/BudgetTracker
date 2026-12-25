import type { Ledger } from '../types/wallet';
import { monthName, shiftMonth } from './display-date';
import { rangeStatistics, spendingRange } from './spending-statistics';

export type CategoryChange = { category: string; nowCentavos: number; thenCentavos: number };
export type MonthComparison = {
  /** Which days are counted, in words. */ days: string;
  now: { incomeCentavos: number; spentCentavos: number };
  /** null when the other month has no record in those days: there is nothing to compare with. */
  then: { incomeCentavos: number; spentCentavos: number } | null;
  /** Largest spending first, by the larger of the two months. */ categories: CategoryChange[];
};

const nameOf = (month: string) => monthName(month).split(' ')[0];

/** The two months before today's month. */
export function comparableMonths(today: string): string[] {
  const month = today.slice(0, 7);
  return [shiftMonth(month, -1), shiftMonth(month, -2)].filter((other, index, all) => other < month && all.indexOf(other) === index);
}

/** This month up to today, beside the same days of an earlier month. A shorter month counts all of its days. */
export function compareMonths(data: Ledger, today: string, other: string): MonthComparison {
  const month = today.slice(0, 7), day = today.slice(8, 10), last = spendingRange(`${other}-01`, 'month').end;
  const end = `${other}-${day}` < last ? `${other}-${day}` : last;
  const now = rangeStatistics(data, { start: `${month}-01`, end: today }), then = rangeStatistics(data, { start: `${other}-01`, end });
  const count = Number(day), otherCount = Number(end.slice(8, 10));
  const days = otherCount < count ? `Days 1–${count} of ${nameOf(month)} and all of ${nameOf(other)}.`
    : count === 1 ? 'Day 1 of both months, so it is a fair match.' : `Days 1–${count} of both months, so it is a fair match.`;
  const rows = new Map(now.categories.map(row => [row.category, { category: row.category, nowCentavos: row.amountCentavos, thenCentavos: 0 }]));
  for (const { category, amountCentavos } of then.categories) {
    const row = rows.get(category);
    if (row) row.thenCentavos = amountCentavos;
    else rows.set(category, { category, nowCentavos: 0, thenCentavos: amountCentavos });
  }
  const size = (row: CategoryChange) => Math.max(row.nowCentavos, row.thenCentavos);
  return {
    days, now: { incomeCentavos: now.incomeCentavos, spentCentavos: now.totalCentavos },
    then: then.count || then.incomeCentavos ? { incomeCentavos: then.incomeCentavos, spentCentavos: then.totalCentavos } : null,
    categories: [...rows.values()].sort((a, b) => size(b) - size(a) || a.category.localeCompare(b.category)),
  };
}
