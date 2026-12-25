import type { QuickAdd } from '../types/daily';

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

// The 52-week ipon: week 1 is ₱50 and each week adds ₱50, so all weeks make ₱68,900.
export const IPON_WEEKS = 52;
const WEEK_STEP_CENTAVOS = 5000;
export const IPON_TARGET_CENTAVOS = WEEK_STEP_CENTAVOS * IPON_WEEKS * (IPON_WEEKS + 1) / 2;
export function iponWeekCentavos(week: number): number { return week * WEEK_STEP_CENTAVOS; }
