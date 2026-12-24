import type { SavingsContribution } from '../storage/savings';
import { shortPesos, sumSavings, type AlkansyaGoal } from './alkansya';

export const IPON_WEEKS = 52;
const WEEK_STEP_CENTAVOS = 5000;
export const IPON_TARGET_CENTAVOS = WEEK_STEP_CENTAVOS * IPON_WEEKS * (IPON_WEEKS + 1) / 2;

export type IponPunch = SavingsContribution & { week?: number | null };
/** amountCentavos is what the week asks for. savedCentavos is what was recorded for it, also after a correction. */
export type IponWeek = { week: number; amountCentavos: number; punched: boolean; savedCentavos: number };

const isWeek = (week: unknown): week is number => Number.isInteger(week) && (week as number) >= 1 && (week as number) <= IPON_WEEKS;

export function iponWeekAmount(week: number): number {
  if (!isWeek(week)) throw new Error('Choose a week from 1 to 52.');
  return week * WEEK_STEP_CENTAVOS;
}

/** The ipon that is open now. Only one runs at a time, and a broken one makes room for the next. */
export function runningIpon<G extends AlkansyaGoal>(goals: G[]): G | null {
  return goals.find(goal => goal.kind === 'ipon' && !goal.brokenOn) ?? null;
}

export function iponCard(goal: AlkansyaGoal, contributions: IponPunch[]) {
  const records = contributions.filter(record => record.goalId === goal.id);
  const savedCentavos = sumSavings(records);
  const paid = new Map<number, number>();
  for (const { week, amountCentavos } of records) {
    if (isWeek(week)) paid.set(week, (paid.get(week) ?? 0) + amountCentavos);
  }
  const weeks: IponWeek[] = Array.from({ length: IPON_WEEKS }, (_, index) => {
    const week = index + 1;
    return { week, amountCentavos: iponWeekAmount(week), punched: paid.has(week), savedCentavos: paid.get(week) ?? 0 };
  });
  // The lowest open week is next, so a deleted week is paid before the later ones.
  const next = weeks.find(week => !week.punched);
  const state: 'running' | 'finished' | 'broken' = goal.brokenOn ? 'broken' : next ? 'running' : 'finished';
  return {
    state,
    weeks,
    punchedCount: paid.size,
    savedCentavos,
    nextWeek: next?.week ?? null,
    nextAmountCentavos: next?.amountCentavos ?? null,
    punchText: next ? `Punch Week ${next.week}, ${shortPesos(next.amountCentavos)}` : `All ${IPON_WEEKS} weeks punched`,
    countText: `${paid.size} of ${IPON_WEEKS} weeks punched`,
  };
}
