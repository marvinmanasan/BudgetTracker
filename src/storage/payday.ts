import type { SQLiteDatabase } from 'expo-sqlite';
import { validateCentavos, validateDate } from '../lib/validation';
import { PAYDAY_CADENCES, type PaydayPlan } from '../types/daily';
import { withDatabase } from './database';

async function readPaydayPlan(db: SQLiteDatabase): Promise<PaydayPlan | null> {
  const row = await db.getFirstAsync<Omit<PaydayPlan, 'showLowFirst'> & { showLowFirst: number }>('SELECT cadence,anchorDate,lowPerDayCentavos,showLowFirst FROM payday');
  return row ? { ...row, showLowFirst: row.showLowFirst === 1 } : null;
}

/** The sahod schedule, or null before it is set up. */
export function getPaydayPlan(name = 'bulsa.db'): Promise<PaydayPlan | null> {
  return withDatabase(name, readPaydayPlan);
}

export async function savePaydayPlan(plan: PaydayPlan, name = 'bulsa.db'): Promise<PaydayPlan | null> {
  plan = { ...plan };
  if (!PAYDAY_CADENCES.includes(plan.cadence)) throw new Error('Choose how often you are paid.');
  validateDate(plan.anchorDate);
  validateCentavos(plan.lowPerDayCentavos);
  if (plan.lowPerDayCentavos < 0) throw new Error('Enter a daily amount of zero or more.');
  if (typeof plan.showLowFirst !== 'boolean') throw new Error('Choose whether a low day shows first.');
  return withDatabase(name, async db => {
    await db.runAsync('INSERT INTO payday(id,cadence,anchorDate,lowPerDayCentavos,showLowFirst) VALUES(1,?,?,?,?) ON CONFLICT(id) DO UPDATE SET cadence=excluded.cadence,anchorDate=excluded.anchorDate,lowPerDayCentavos=excluded.lowPerDayCentavos,showLowFirst=excluded.showLowFirst',
      plan.cadence, plan.anchorDate, plan.lowPerDayCentavos, plan.showLowFirst ? 1 : 0);
    return readPaydayPlan(db);
  }, true);
}

export function clearPaydayPlan(name = 'bulsa.db'): Promise<PaydayPlan | null> {
  return withDatabase(name, async db => {
    await db.runAsync('DELETE FROM payday');
    return readPaydayPlan(db);
  }, true);
}
