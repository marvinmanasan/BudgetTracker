// The words on Overview: one true line for each shortcut, the week's thread and the paper in the pocket.
import type { Savings } from '../storage/savings';
import type { EarnedPatch } from '../types/daily';
import { alkansya, overviewGoal, savedByGoal, shortPesos } from './alkansya';
import { percentLabel } from './money';
import type { PocketFind } from './pocket-finds';
import { dayState, lastSevenDays, monthThread, noSpendAction, type ThreadIndex } from './thread';
import { wrapShortcutText } from './month-wrap';

const HIDDEN_AMOUNT = '₱••••';

/** The paper in two parts: the bold fact, and the rest. While hidden, the rest holds no amount. */
export function findPaper({ text, hiddenText }: PocketFind, hidden: boolean): { title: string; text?: string } {
  const total = text.startsWith(hiddenText + ', ') ? text.slice(hiddenText.length + 2) : '';
  if (!total) return { title: `${hidden ? hiddenText : text}.` };
  return { title: `${hiddenText}.`, text: hidden ? `${HIDDEN_AMOUNT} so far` : total };
}

export type ShortcutLine = { title: string; status: string };

export function wrapLine(months: string[], today: string, lastWrapOpened: string | null): ShortcutLine {
  const text = wrapShortcutText(months, today, lastWrapOpened);
  if (!months.length) return { title: 'Month wrap', status: text };
  const [title, ready] = text.split(', ');
  return { title, status: ready ? 'Ready to open' : 'Opened' };
}

export function alkansyaLine({ goals, contributions }: Savings): string {
  const goal = overviewGoal(goals, contributions);
  if (!goal) return goals.length ? 'Start a new one' : 'Start an alkansya';
  const saved = savedByGoal(contributions).get(goal.id) ?? 0;
  if (alkansya(goal, saved).state === 'ready') return 'Ready to break open';
  return `${percentLabel(saved, goal.targetCentavos)} full`;
}

export function patchesLine(earned: readonly EarnedPatch[]): string {
  const sewn = earned.filter(patch => patch.sewnOn !== null).length, loose = earned.length - sewn;
  return loose ? `${loose} ready to sew` : sewn ? `${sewn} sewn` : 'None yet';
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const weekday = (date: string) => WEEKDAYS[new Date(date + 'T00:00:00Z').getUTCDay()];

/** What today may still cost for a star, or nothing without a limit, once it is passed or while amounts are hidden. */
export function starText(index: ThreadIndex, today: string, hidden: boolean): string {
  const left = index.leftOn(today);
  return hidden || left === null || left <= 0 || index.noSpendDays.has(today) ? '' : `${shortPesos(left)} left for a star`;
}

/** Everything the thread card says. */
export function weekThread(index: ThreadIndex, today: string, hidden = false) {
  const week = lastSevenDays(index, today), now = dayState(index, today, today);
  const sewnThisMonth = monthThread(index, today.slice(0, 7), today).sewn;
  const sewn = week.filter(day => day.state === 'sewn' || day.state === 'star').length;
  const loose = week.filter(day => day.state === 'loose').map(day => weekday(day.date));
  return {
    days: week.map(({ date, state }) => ({ label: date === today ? 'Today' : weekday(date).slice(0, 3), mark: state })),
    countText: `${sewnThisMonth} ${sewnThisMonth === 1 ? 'day' : 'days'} recorded`,
    todayText: now === 'star' ? 'Nothing spent today' : starText(index, today, hidden) || (now === 'sewn' ? 'Today is recorded' : 'Today is still open'),
    spoken: [`Last 7 days: ${sewn} recorded`, ...(loose.length ? [`${loose.join(' and ')} missed`] : []), now === 'star' ? 'nothing spent today' : now === 'sewn' ? 'today recorded' : 'today open'].join(', '),
    /** null once today has an expense. */
    noSpend: noSpendAction(index, today, today),
  };
}

/** The top of each row in this order, and the height of them all. */
export function rowTops(order: readonly string[], height: (id: string) => number): { tops: Map<string, number>; total: number } {
  const tops = new Map<string, number>();
  let total = 0;
  for (const id of order) { tops.set(id, total); total += height(id); }
  return { tops, total };
}

const placed = (others: readonly string[], id: string, at: number) => [...others.slice(0, at), id, ...others.slice(at)];

/** The order while a row is held at this top: it takes the place of the first row it covers less than halfway. */
export function heldOrder(order: readonly string[], id: string, top: number, height: (id: string) => number): string[] {
  const others = order.filter(other => other !== id);
  const { tops } = rowTops(others, height);
  const at = others.findIndex(other => top < tops.get(other)! + height(other) / 2);
  return placed(others, id, at < 0 ? others.length : at);
}

/** The order after one step up (-1) or down (1). At the end it stays the same. */
export function steppedOrder(order: readonly string[], id: string, step: 1 | -1): string[] {
  const from = order.indexOf(id), to = Math.min(order.length - 1, Math.max(0, from + step));
  return placed(order.filter(other => other !== id), id, to);
}
