import type { SQLiteDatabase } from 'expo-sqlite';
import { localDate, validateDate } from '../lib/validation';
import type { NoSpendDay } from '../types/daily';
import { withDatabase } from './database';

// Internal reader: call inside the storage queue.
export function readNoSpendDays(db: SQLiteDatabase): Promise<NoSpendDay[]> {
  return db.getAllAsync<NoSpendDay>('SELECT date,createdAt FROM no_spend_days ORDER BY date');
}

/** Marked days, oldest first. A day with an expense added later stays marked, and counts again once that expense is gone. */
export function getNoSpendDays(name = 'bulsa.db'): Promise<NoSpendDay[]> {
  return withDatabase(name, readNoSpendDays);
}

/** Marks today or a past day as spent ₱0. Marking it again changes nothing. */
export async function markNoSpendDay(date: string, name = 'bulsa.db', today = localDate()): Promise<NoSpendDay[]> {
  validateDate(date);
  if (date > today) throw new Error('Choose today or an earlier day.');
  return withDatabase(name, async db => {
    if (await db.getFirstAsync("SELECT id FROM transactions WHERE date=? AND type='expense' LIMIT 1", date)) throw new Error('This day already has an expense.');
    await db.runAsync('INSERT OR IGNORE INTO no_spend_days(date,createdAt) VALUES(?,?)', date, new Date().toISOString());
    return readNoSpendDays(db);
  }, true);
}

export async function unmarkNoSpendDay(date: string, name = 'bulsa.db'): Promise<NoSpendDay[]> {
  validateDate(date);
  return withDatabase(name, async db => {
    await db.runAsync('DELETE FROM no_spend_days WHERE date=?', date);
    return readNoSpendDays(db);
  }, true);
}
