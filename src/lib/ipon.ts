import type { SavingsContribution } from '../storage/savings';
import type { IponPlan } from '../types/daily';
import { sumSavings, type AlkansyaGoal } from './alkansya';
import { IPON_WEEKS, iponStep, iponTarget, iponWeekCentavos, iponWeekOf, iponWeekStart, weekdayIndex } from './daily-records';
import { readableDateRange } from './display-date';
import { shortPesos } from './money';

export { IPON_WEEKS, iponTarget, iponWeekOf };

export type IponPunch = SavingsContribution & { week?: number | null };
/** amountCentavos is what the week asks for, null in a plan without an amount. savedCentavos is what was recorded for it, also after a correction. */
export type IponWeek = { week: number; amountCentavos: number | null; punched: boolean; savedCentavos: number };

const isWeek = (week: unknown): week is number => Number.isInteger(week) && (week as number) >= 1 && (week as number) <= IPON_WEEKS;
const weeksText = (count: number) => `${count} ${count === 1 ? 'week' : 'weeks'}`;

/** What a plan costs before it starts. */
export function iponPreview(plan: Exclude<IponPlan, 'any'>, stepCentavos: number) {
  const targetCentavos = iponTarget(plan, stepCentavos);
  return { targetCentavos, first: stepCentavos, last: iponWeekCentavos({ targetCentavos, plan }, IPON_WEEKS) };
}

/** The ipon that is open now. Only one runs at a time, and a broken one makes room for the next. */
export function runningIpon<G extends AlkansyaGoal>(goals: G[]): G | null {
  return goals.find(goal => goal.kind === 'ipon' && !goal.brokenOn) ?? null;
}

/** An ipon without an amount: this week, and the weeks in a row that have a save. */
function weeklyStreak(startedOn: string, records: IponPunch[], paid: Map<number, number>, today: string) {
  const now = Math.max(1, iponWeekOf(startedOn, today)), over = now > IPON_WEEKS;
  // A week that is not over yet cannot break the streak.
  let from = over ? IPON_WEEKS : paid.has(now) ? now : now - 1, streak = 0;
  while (from >= 1 && paid.has(from)) { streak++; from--; }
  let best = 0, run = 0;
  for (let week = 1; week <= IPON_WEEKS; week++) { run = paid.has(week) ? run + 1 : 0; best = Math.max(best, run); }
  const days: number[] = Array(7).fill(0);
  if (!over) for (const { date, amountCentavos } of records) if (iponWeekOf(startedOn, date) === now) days[weekdayIndex(date)] += amountCentavos;
  const saved = paid.has(now);
  return {
    now, over, streak, best, days, today: weekdayIndex(today), weekCentavos: paid.get(now) ?? 0,
    text: saved ? 'This week is saved. You can still add more.'
      : streak ? 'Save any amount by Sunday to keep your streak.'
        : paid.size ? `No savings last week. Your money and ${weeksText(paid.size)} are safe. Save any amount to start again.`
          : 'Save any amount to start your streak.',
  };
}

export function iponCard(goal: AlkansyaGoal, contributions: IponPunch[], today: string) {
  const plan: IponPlan = goal.plan ?? 'grows', startedOn = goal.startedOn, freely = plan === 'any' && !!startedOn;
  const records = contributions.filter(record => record.goalId === goal.id);
  const savedCentavos = sumSavings(records);
  const paid = new Map<number, number>();
  for (const { week, date, amountCentavos } of records) {
    // A save dated after today does not count until that day.
    const at = !freely ? week : date <= today ? iponWeekOf(startedOn, date) : null;
    if (isWeek(at)) paid.set(at, (paid.get(at) ?? 0) + amountCentavos);
  }
  const weekly = freely ? weeklyStreak(startedOn, records, paid, today) : null;
  const weeks: IponWeek[] = Array.from({ length: IPON_WEEKS }, (_, index) => {
    const week = index + 1;
    return { week, amountCentavos: weekly ? null : iponWeekCentavos(goal, week), punched: paid.has(week), savedCentavos: paid.get(week) ?? 0 };
  });
  // The lowest open week is next, so a deleted week is paid before the later ones. Without an amount it is this week.
  const next = weekly ? weeks.find(({ week, punched }) => week === weekly.now && !punched) : weeks.find(week => !week.punched);
  const finished = weekly ? weekly.over : !next;
  const state: 'running' | 'finished' | 'broken' = goal.brokenOn ? 'broken' : finished ? 'finished' : 'running';
  // A set amount cannot be paid ahead. An ipon from before plans existed has no start day, so it is always open.
  const waits = !weekly && !!next && !!startedOn && next.week > iponWeekOf(startedOn, today);
  const step = weekly ? '' : shortPesos(iponStep({ targetCentavos: goal.targetCentavos, plan }));
  return {
    state,
    plan,
    weeks,
    weekly,
    /** One mark a week: 1 has a save, x is over without one, 0 is open. */
    marks: weeks.map(({ week, punched }) => punched ? '1' : weekly && week < weekly.now ? 'x' : '0').join(''),
    punchedCount: paid.size,
    savedCentavos,
    /** The next week is paid up to now, and opens on a later Monday. */
    waits,
    nextWeek: next?.week ?? null,
    nextAmountCentavos: next?.amountCentavos ?? null,
    planText: weekly ? '' : waits ? `Week ${next!.week} opens on Monday, ${readableDateRange(iponWeekStart(startedOn!, next!.week), iponWeekStart(startedOn!, next!.week))}.` : `${plan === 'same' ? `${step} every week.` : `Each week adds ${step} more.`} A late week waits for you.`,
    punchText: next?.amountCentavos ? `Punch Week ${next.week}, ${shortPesos(next.amountCentavos)}` : finished ? weekly ? `${paid.size} of ${IPON_WEEKS} weeks saved` : `All ${IPON_WEEKS} weeks punched` : '',
    countText: `${paid.size} of ${IPON_WEEKS} weeks ${weekly ? 'saved' : 'punched'}`,
  };
}
