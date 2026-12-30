import type { SQLiteDatabase } from 'expo-sqlite';
import { billsInWindow } from '../lib/bills';
import { shiftLimitDate, type SpendingLimit } from '../lib/spending-limits';
import { dayAmounts } from '../lib/thread';
import { localDate } from '../lib/validation';
import type { Bill, BillMonth } from '../types/bill';
import type { DayAmount } from '../types/daily';
import type { Transaction } from '../types/transaction';
import type { MonthlyLimit } from './budgets';
import type { BudgetPeriod } from './budget-periods';
import { withDatabase } from './database';

// A finished day keeps the amount it had. Changing a bill or a limit counts from that day on.

/** The finished days whose amount a later change would have moved, oldest first. */
export function getDayAmounts(name = 'bulsa.db'): Promise<DayAmount[]> {
  return withDatabase(name, db => db.getAllAsync<DayAmount>('SELECT date,amountCentavos FROM day_amounts ORDER BY date'));
}

/** The amount for any day, from what is saved now. Reads only the expenses that paid a bill. */
async function readAmounts(db: SQLiteDatabase) {
  const bills = {
    bills: (await db.getAllAsync<Omit<Bill, 'remind'> & { remind: number }>('SELECT * FROM bills ORDER BY rowid')).map(row => ({ ...row, remind: row.remind === 1 })),
    months: await db.getAllAsync<BillMonth>('SELECT * FROM bill_months ORDER BY rowid'),
  };
  const payments = await db.getAllAsync<Transaction>("SELECT * FROM transactions WHERE type='expense' AND id IN (SELECT transactionId FROM bill_months)");
  return dayAmounts({
    rules: await db.getAllAsync<SpendingLimit>('SELECT * FROM spending_limits ORDER BY startDate DESC,id'),
    periods: await db.getAllAsync<BudgetPeriod>('SELECT * FROM budget_periods ORDER BY startDate DESC,id'),
    monthlyLimits: await db.getAllAsync<MonthlyLimit>('SELECT month,limitCentavos FROM monthly_limits'),
  }, billsInWindow(bills, payments));
}

const FORGOTTEN_DAYS = 366;
/** Every recorded day before today, and each day of the past year since the first record, for an entry added late. */
async function finishedDays(db: SQLiteDatabase, today: string) {
  const rows = await db.getAllAsync<{ date: string }>(
    `SELECT date FROM transactions WHERE date<? UNION SELECT date FROM transfers WHERE date<?
     UNION SELECT date FROM savings_contributions WHERE date<? UNION SELECT date FROM no_spend_days WHERE date<? ORDER BY date`, today, today, today, today);
  const days = new Set(rows.map(row => row.date));
  if (!rows.length) return days;
  const yearAgo = shiftLimitDate(today, -FORGOTTEN_DAYS);
  for (let date = rows[0].date > yearAgo ? rows[0].date : yearAgo; date < today; date = shiftLimitDate(date, 1)) days.add(date);
  return days;
}

/**
 * Runs a change of a bill or a limit, and saves the old amount of every finished day it would have moved.
 * Call inside the storage queue, in the same write. The first saved amount stays. A day that had no amount
 * keeps none here, so a first limit still counts for the days before it.
 */
export async function keepFinishedDays<T>(db: SQLiteDatabase, change: () => Promise<T>, today = localDate()): Promise<T> {
  const before = await readAmounts(db);
  const result = await change();
  const after = await readAmounts(db);
  const kept = [...await finishedDays(db, today)].flatMap(date => { const amount = before(date); return amount === null || amount === after(date) ? [] : [[date, amount]]; });
  // Batches stay below SQLite's variable limit on mobile.
  for (let offset = 0; offset < kept.length; offset += 400) {
    const batch = kept.slice(offset, offset + 400);
    await db.runAsync(`INSERT OR IGNORE INTO day_amounts(date,amountCentavos) VALUES${batch.map(() => '(?,?)').join(',')}`, ...batch.flat());
  }
  return result;
}

/** The same for a change of saved expenses. One that paid a bill moves the amount of every day in its period; any other costs one small read. */
export async function keepPaidDays<T>(db: SQLiteDatabase, ids: readonly string[], change: () => Promise<T>): Promise<T> {
  for (let offset = 0; offset < ids.length; offset += 400) {
    const batch = ids.slice(offset, offset + 400);
    if (await db.getFirstAsync(`SELECT billId FROM bill_months WHERE transactionId IN (${batch.map(() => '?').join(',')}) LIMIT 1`, ...batch)) return keepFinishedDays(db, change);
  }
  return change();
}
