import type { IponPlan, QuickAdd } from '../types/daily';

// Rules for the daily records that storage and backups both enforce.

export const MAX_QUICK_ADDS = 6;
/** The longest name to type, so a chip stays on its line. */
export const QUICK_ADD_NAME_MAX_LENGTH = 24;
/** The longest name records and backups accept. It is wider, so a restore never fails on a name that was once allowed. */
export const MAX_QUICK_ADD_NAME = 60;

/** The chips everyone starts with, also after restoring a backup from before quick add existed. */
export const STARTER_QUICK_ADDS: readonly QuickAdd[] = [
  { id: 'quick-jeep', name: 'Jeep', category: 'Transport', amountCentavos: 1300, position: 0, confirmed: false },
  { id: 'quick-kape', name: 'Kape', category: 'Food', amountCentavos: 4500, position: 1, confirmed: false },
  { id: 'quick-lunch', name: 'Lunch', category: 'Food', amountCentavos: 12000, position: 2, confirmed: false },
];

// The 52-week ipon. A plan with an amount is told by its plan and target alone: the target divides back
// into the weekly amount. "any" has no target. It keeps NO_TARGET, because every goal stores a positive one.
export const IPON_WEEKS = 52;
const ALL_STEPS = IPON_WEEKS * (IPON_WEEKS + 1) / 2;
export const IPON_NO_TARGET = 1;
/** The plan of 3.0.0: ₱50 more each week, ₱68,900 in all. */
export const IPON_TARGET_CENTAVOS = 5000 * ALL_STEPS;

type IponTarget = { targetCentavos: number; plan?: IponPlan | null };
export function iponTarget(plan: IponPlan, stepCentavos: number): number {
  return plan === 'any' ? IPON_NO_TARGET : stepCentavos * (plan === 'same' ? IPON_WEEKS : ALL_STEPS);
}
/** The amount of week 1, which is also what a growing plan adds each week. */
export function iponStep({ targetCentavos, plan }: IponTarget): number { return targetCentavos / (plan === 'same' ? IPON_WEEKS : ALL_STEPS); }
export function iponWeekCentavos(goal: IponTarget, week: number): number { return iponStep(goal) * (goal.plan === 'same' ? 1 : week); }
/** True when the plan, target and start day of an ipon fit together. */
export function isIponPlan({ targetCentavos, plan, startedOn }: IponTarget & { startedOn?: string | null }): boolean {
  if (plan === 'any') return targetCentavos === IPON_NO_TARGET && !!startedOn;
  // Only an ipon from before plans existed has no start day.
  return (plan === 'same' && !!startedOn || plan === 'grows') && Number.isInteger(iponStep({ targetCentavos, plan }));
}

const dayNumber = (date: string) => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) / 86400000;
/** Monday is 0. January 1, 1970 was a Thursday. */
export const weekdayIndex = (date: string) => ((dayNumber(date) + 3) % 7 + 7) % 7;
/** The week of the ipon a date is in. Weeks run Monday to Sunday, and week 1 is the one it started in. */
export function iponWeekOf(startedOn: string, date: string): number {
  return (dayNumber(date) - weekdayIndex(date) - dayNumber(startedOn) + weekdayIndex(startedOn)) / 7 + 1;
}
/** The Monday a week opens on. */
export function iponWeekStart(startedOn: string, week: number): string {
  return new Date((dayNumber(startedOn) - weekdayIndex(startedOn) + (week - 1) * 7) * 86400000).toISOString().slice(0, 10);
}
