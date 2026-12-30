import { localDate } from '../lib/validation';
import { withDatabase } from './database';
import { keepFinishedDays } from './day-amounts';

export type MonthlyLimit = { month: string; limitCentavos: number };

// Only the current calendar month calls this automatically. Browsing past/future
// months stays read-only, and an explicit zero always wins over copying.
// The newest earlier limit, unless a limit was deleted after it: a deleted limit stays deleted.
const CARRIED_LIMIT = `SELECT limitCentavos FROM monthly_limits
  WHERE month=(SELECT MAX(month) FROM monthly_limits WHERE month<?)
  AND NOT EXISTS (SELECT 1 FROM removed_monthly_limits WHERE month>monthly_limits.month AND month<=?)`;

/** This month's limit. Without one, the last limit set carries over, even if Bulsa was not opened for months. */
export async function ensureMonthlyLimit(month: string, name = 'bulsa.db'): Promise<number | null> {
  validateMonth(month);
  // Most calls change nothing (this month already has a limit, or there is none to copy), so
  // check with a plain read first and open a write transaction only when a copy is needed.
  const needsCopy = await withDatabase(name, async db => {
    const existing = await db.getFirstAsync<{ limitCentavos: number }>('SELECT limitCentavos FROM monthly_limits WHERE month=?', month);
    if (existing) return { done: existing.limitCentavos };
    return await db.getFirstAsync(CARRIED_LIMIT, month, month) ? null : { done: null };
  });
  if (needsCopy) return needsCopy.done;
  // The write re-checks everything itself, so a change between the two steps stays safe.
  return withDatabase(name, async db => {
    const existing = await db.getFirstAsync<{ limitCentavos: number }>('SELECT limitCentavos FROM monthly_limits WHERE month=?', month);
    if (existing) return existing.limitCentavos;
    const carried = await db.getFirstAsync<{ limitCentavos: number }>(CARRIED_LIMIT, month, month);
    if (!carried) return null;
    await db.runAsync('INSERT INTO monthly_limits(month,limitCentavos) VALUES(?,?)', month, carried.limitCentavos);
    return carried.limitCentavos;
  }, true);
}

export function validateMonth(month: string): void {
  if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month.startsWith('0000-')) {
    throw new Error('Choose a valid month in YYYY-MM format (years 0001–9999).');
  }
}

export async function getMonthlyLimit(month: string, name = 'bulsa.db'): Promise<number | null> {
  validateMonth(month);
  return withDatabase(name, async db => {
    const row = await db.getFirstAsync<{ limitCentavos: number }>(
      'SELECT limitCentavos FROM monthly_limits WHERE month=?', month,
    );
    return row?.limitCentavos ?? null;
  });
}

// expectedLimit is the limit the form loaded (null when none existed). The save is
// refused if the stored row no longer matches, so a stale form cannot overwrite it.
// Finished days keep the amount they had, also when the limit is deleted.
export async function setMonthlyLimit(month: string, limitCentavos: number, expectedLimit: number | null, name = 'bulsa.db', today = localDate()): Promise<void> {
  validateMonth(month);
  if (!Number.isSafeInteger(limitCentavos) || limitCentavos < 0) {
    throw new Error('The monthly limit must be nonnegative safe integer centavos.');
  }
  await withDatabase(name, async db => {
    const current = await db.getFirstAsync<{ limitCentavos: number }>('SELECT limitCentavos FROM monthly_limits WHERE month=?', month);
    if ((current?.limitCentavos ?? null) !== expectedLimit) {
      throw new Error('This limit changed. Reopen it before saving.');
    }
    const allocations = await db.getAllAsync<{ limitCentavos: number }>('SELECT limitCentavos FROM category_allocations WHERE month=?', month);
    let allocated = 0;
    for (const allocation of allocations) {
      allocated += allocation.limitCentavos;
      if (!Number.isSafeInteger(allocated) || allocated > limitCentavos) {
        throw new Error('Reduce category allocations before lowering the monthly limit.');
      }
    }
    await keepFinishedDays(db, () => db.runAsync(
      'INSERT INTO monthly_limits(month,limitCentavos) VALUES(?,?) ON CONFLICT(month) DO UPDATE SET limitCentavos=excluded.limitCentavos',
      month, limitCentavos,
    ), today);
    await db.runAsync('DELETE FROM removed_monthly_limits WHERE month=?', month);
  }, true);
}

export async function deleteMonthlyLimit(month: string, expectedLimit: number, name = 'bulsa.db', today = localDate()): Promise<void> {
  validateMonth(month);
  await withDatabase(name, async db => {
    const current = await db.getFirstAsync<MonthlyLimit>('SELECT month,limitCentavos FROM monthly_limits WHERE month=?', month);
    if (!current || current.limitCentavos !== expectedLimit) {
      throw new Error('This limit changed. Refresh before deleting it.');
    }
    await db.runAsync('DELETE FROM category_allocations WHERE month=?', month);
    await keepFinishedDays(db, () => db.runAsync('DELETE FROM monthly_limits WHERE month=?', month), today);
    await db.runAsync('INSERT OR IGNORE INTO removed_monthly_limits(month) VALUES(?)', month);
  }, true);
}

export async function getMonthlyLimits(name = 'bulsa.db'): Promise<MonthlyLimit[]> {
  return withDatabase(name, db => db.getAllAsync<MonthlyLimit>(
    'SELECT month,limitCentavos FROM monthly_limits ORDER BY month DESC',
  ));
}
