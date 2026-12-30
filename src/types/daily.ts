// The records behind the daily features of 3.0.0. Dates are local days, YYYY-MM-DD.

/** One quick add chip. A starter chip stays unconfirmed until its real price is entered once. */
export type QuickAdd = {
  id: string; name: string; category: string; amountCentavos: number; position: number; confirmed: boolean;
};

/** A day marked as spent ₱0. It counts only while that date has no expense. */
export type NoSpendDay = { date: string; createdAt: string };

export const PATCH_IDS = ['streak-7', 'saved-10000', 'no-spend-3', 'alkansya-full', 'under-limit', 'parol', 'saranggola', 'tag-ulan', 'within-budget-7'] as const;
export type PatchId = typeof PATCH_IDS[number];
/** An earned patch is never taken away. sewnOn is null while it lies loose. */
export type EarnedPatch = { patchId: PatchId; earnedOn: string; sewnOn: string | null };

export const PAYDAY_CADENCES = ['weekly', 'biweekly', 'semimonthly', 'monthly', 'once'] as const;
export type PaydayCadence = typeof PAYDAY_CADENCES[number];
/** anchorDate is one known payday. semimonthly means the 15th and the last day of the month. */
export type PaydayPlan = { cadence: PaydayCadence; anchorDate: string; lowPerDayCentavos: number; showLowFirst: boolean };

export const POCKET_FABRICS = ['theme', 'canvas', 'black-denim', 'banig'] as const;
export type PocketFabric = typeof POCKET_FABRICS[number];

/** Added to a savings goal: an ordinary goal, or the 52-week ipon. brokenOn is set once the alkansya is broken open. */
export type SavingsGoalKind = 'goal' | 'ipon';
/** How the 52-week ipon is saved. any: what you can, one save keeps the week. same: one amount every week. grows: that amount more each week. */
export type IponPlan = 'any' | 'same' | 'grows';
/** The amount a finished day keeps, saved when a bill or limit changed later. */
export type DayAmount = { date: string; amountCentavos: number };
