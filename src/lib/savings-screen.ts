import type { SavingsContribution, SavingsGoal } from '../storage/savings';
import { finishedGoals, overviewGoal, savedByGoal } from './alkansya';
import { displayDate } from './display-date';
import { IPON_WEEKS, iponCard, iponWeekOf, runningIpon } from './ipon';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Dec 8"; another year keeps the year. */
export function shortDate(iso: string, today: string): string {
  const label = `${MONTHS[Number(iso.slice(5, 7)) - 1] ?? displayDate(iso)} ${Number(iso.slice(8, 10))}`;
  return iso.slice(0, 4) === today.slice(0, 4) ? label : `${label}, ${iso.slice(0, 4)}`;
}

/** The ipon week a record paid, and its note unless that only says the same. */
export function recordText(record: SavingsContribution, startedOn?: string | null): { week: string; note: string } {
  const at = record.week ?? (startedOn ? iponWeekOf(startedOn, record.date) : null);
  const week = at && at >= 1 && at <= IPON_WEEKS ? `Week ${at}` : '';
  return { week, note: record.note === week ? '' : record.note };
}

/** The goals an ordinary savings record can go to. The ipon is paid on its card. */
export const openGoals = (goals: SavingsGoal[]) => goals.filter(goal => !goal.brokenOn && goal.kind !== 'ipon');
/** The goal to show first: the open one with the newest record. */
export const firstGoal = (goals: SavingsGoal[], contributions: SavingsContribution[]) => overviewGoal(openGoals(goals), contributions);

/** Everything the Savings screen lists, worked out once for each copy of the records. */
export function savingsLists(goals: SavingsGoal[], contributions: SavingsContribution[], today: string) {
  const ipon = runningIpon(goals);
  const saved = savedByGoal(contributions);
  return { saved, open: openGoals(goals), ipon, card: ipon && iponCard(ipon, contributions, today), finished: finishedGoals(goals, saved) };
}
