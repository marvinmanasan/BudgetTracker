import type { SavingsContribution, SavingsGoal } from '../storage/savings';
import { finishedGoals, overviewGoal, savedByGoal } from './alkansya';
import { displayDate } from './display-date';
import { iponCard, runningIpon } from './ipon';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Dec 8"; another year keeps the year. */
export function shortDate(iso: string, today: string): string {
  const label = `${MONTHS[Number(iso.slice(5, 7)) - 1] ?? displayDate(iso)} ${Number(iso.slice(8, 10))}`;
  return iso.slice(0, 4) === today.slice(0, 4) ? label : `${label}, ${iso.slice(0, 4)}`;
}

/** The ipon week a record paid, and its note unless that only says the same. */
export function recordText(record: SavingsContribution): { week: string; note: string } {
  const week = record.week ? `Week ${record.week}` : '';
  return { week, note: record.note === week ? '' : record.note };
}

/** The goals an ordinary savings record can go to. The ipon is paid by punching its card. */
export const openGoals = (goals: SavingsGoal[]) => goals.filter(goal => !goal.brokenOn && goal.kind !== 'ipon');
/** The goal to show first: the open one with the newest record. */
export const firstGoal = (goals: SavingsGoal[], contributions: SavingsContribution[]) => overviewGoal(openGoals(goals), contributions);

/** Everything the Savings screen lists, worked out once for each copy of the records. */
export function savingsLists(goals: SavingsGoal[], contributions: SavingsContribution[]) {
  const ipon = runningIpon(goals);
  const saved = savedByGoal(contributions);
  return { saved, open: openGoals(goals), ipon, card: ipon && iponCard(ipon, contributions), finished: finishedGoals(goals, saved) };
}
