import type { SQLiteDatabase } from 'expo-sqlite';
import { BILL_NAME_MAX_LENGTH, firstMonth, MAX_BILLS } from '../lib/bills';
import { localDate, validateCentavos, validateDate } from '../lib/validation';
import type { Bill, BillKey, BillMonth, Bills, LowAmount } from '../types/bill';
import { withDatabase } from './database';
import { keepFinishedDays } from './day-amounts';

// Bills never move money. They remember what repeats, and which expense paid which month.

export type BillInput = Pick<Bill, 'id' | 'name' | 'amountCentavos' | 'category' | 'walletId' | 'dueDay' | 'remind'>;

async function readBills(db: SQLiteDatabase): Promise<Bills> {
  const rows = await db.getAllAsync<Omit<Bill, 'remind'> & { remind: number }>('SELECT id,name,amountCentavos,category,walletId,dueDay,remind,startMonth,createdOn,endedOn FROM bills ORDER BY rowid');
  return {
    bills: rows.map(row => ({ ...row, remind: row.remind === 1 })),
    months: await db.getAllAsync<BillMonth>('SELECT billId,month,movedTo,status,transactionId FROM bill_months ORDER BY rowid'),
  };
}

export function getBills(name = 'bulsa.db'): Promise<Bills> {
  return withDatabase(name, readBills);
}

function checked(input: BillInput): BillInput {
  const name = typeof input.name === 'string' ? input.name.trim().normalize('NFC') : '';
  if (typeof input.id !== 'string' || !input.id.trim()) throw new Error('A bill ID is required.');
  if (!name || name.length > BILL_NAME_MAX_LENGTH) throw new Error(`Enter a name with 1 to ${BILL_NAME_MAX_LENGTH} characters.`);
  validateCentavos(input.amountCentavos, true);
  if (typeof input.category !== 'string' || !input.category.trim()) throw new Error('Choose a category for this bill.');
  if (!Number.isInteger(input.dueDay) || input.dueDay < 1 || input.dueDay > 31) throw new Error('Choose a day of the month.');
  if (typeof input.remind !== 'boolean') throw new Error('Choose whether to show a reminder.');
  return { ...input, name };
}

async function openBill(db: SQLiteDatabase, id: string) {
  const bill = await db.getFirstAsync<{ dueDay: number; startMonth: string }>('SELECT dueDay,startMonth FROM bills WHERE id=? AND endedOn IS NULL', id);
  if (!bill) throw new Error('This bill no longer exists.');
  return bill;
}

export async function addBill(input: BillInput, name = 'bulsa.db', today = localDate()): Promise<Bills> {
  const bill = checked(input);
  return withDatabase(name, async db => {
    const count = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM bills WHERE endedOn IS NULL');
    if ((count?.n ?? 0) >= MAX_BILLS) throw new Error(`You can keep up to ${MAX_BILLS} bills. Delete one first.`);
    await db.runAsync('INSERT INTO bills(id,name,amountCentavos,category,walletId,dueDay,remind,startMonth,createdOn) VALUES(?,?,?,?,?,?,?,?,?)',
      bill.id, bill.name, bill.amountCentavos, bill.category, bill.walletId, bill.dueDay, bill.remind ? 1 : 0, firstMonth(bill.dueDay, today), today);
    return readBills(db);
  }, true);
}

/** Changes a bill from today on: finished days keep the amount they had. A new day that has already passed this month starts next month, so a change never makes a bill late. */
export async function updateBill(input: BillInput, name = 'bulsa.db', today = localDate()): Promise<Bills> {
  const bill = checked(input);
  return withDatabase(name, async db => {
    const saved = await openBill(db, bill.id), start = firstMonth(bill.dueDay, today);
    // Before the first month starts, correcting the day can also bring the first payment forward.
    const reschedule = start > saved.startMonth || saved.startMonth > today.slice(0, 7);
    const startMonth = saved.dueDay !== bill.dueDay && reschedule ? start : saved.startMonth;
    await keepFinishedDays(db, () => db.runAsync('UPDATE bills SET name=?,amountCentavos=?,category=?,walletId=?,dueDay=?,remind=?,startMonth=? WHERE id=?',
      bill.name, bill.amountCentavos, bill.category, bill.walletId, bill.dueDay, bill.remind ? 1 : 0, startMonth, bill.id), today);
    return readBills(db);
  }, true);
}

/** Stops a bill. Its expenses stay, and so does its past, which finished days were counted with. */
export async function deleteBill(id: string, name = 'bulsa.db', today = localDate()): Promise<Bills> {
  return withDatabase(name, async db => {
    await openBill(db, id);
    await db.runAsync('UPDATE bills SET endedOn=? WHERE id=?', today, id);
    return readBills(db);
  }, true);
}

/** Call inside the storage queue, in the same write as the expense, so a payment is never saved without its bill or the other way round. */
export async function markBillPaid(db: SQLiteDatabase, { billId, month }: BillKey, transactionId: string, status: 'paid' | 'linked' = 'paid', today = localDate()) {
  await openBill(db, billId);
  const old = await db.getFirstAsync<BillMonth>('SELECT status,transactionId FROM bill_months WHERE billId=? AND month=?', billId, month);
  // A month whose expense was deleted can be paid again.
  if (old?.transactionId && old.transactionId !== transactionId && await db.getFirstAsync("SELECT id FROM transactions WHERE id=? AND type='expense'", old.transactionId)) throw new Error('This bill is already paid for this month.');
  if (old?.status === 'skipped') throw new Error('This bill was skipped for this month. Bring it back first.');
  await keepFinishedDays(db, () => db.runAsync('INSERT INTO bill_months(billId,month,status,transactionId) VALUES(?,?,?,?) ON CONFLICT(billId,month) DO UPDATE SET status=excluded.status,transactionId=excluded.transactionId', billId, month, status, transactionId), today);
}

function checkMonth({ month }: BillKey) { validateDate(month + '-01'); }

/** Marks a month paid by an expense that is already saved. No balance changes. */
export async function linkBill(key: BillKey, transactionId: string, name = 'bulsa.db', today = localDate()): Promise<Bills> {
  key = { ...key }; checkMonth(key);
  return withDatabase(name, async db => {
    if (!await db.getFirstAsync("SELECT id FROM transactions WHERE id=? AND type='expense'", transactionId)) throw new Error('This expense no longer exists.');
    if (await db.getFirstAsync('SELECT billId FROM bill_months WHERE transactionId=? AND NOT (billId=? AND month=?)', transactionId, key.billId, key.month)) throw new Error('This expense already paid another bill.');
    await markBillPaid(db, key, transactionId, 'linked', today);
    return readBills(db);
  }, true);
}

export async function skipBill(key: BillKey, name = 'bulsa.db', today = localDate()): Promise<Bills> {
  key = { ...key }; checkMonth(key);
  return withDatabase(name, async db => {
    await openBill(db, key.billId);
    await keepFinishedDays(db, () => db.runAsync("INSERT INTO bill_months(billId,month,status) VALUES(?,?,'skipped') ON CONFLICT(billId,month) DO UPDATE SET status='skipped',transactionId=NULL", key.billId, key.month), today);
    return readBills(db);
  }, true);
}

export async function moveBill(key: BillKey, movedTo: string, name = 'bulsa.db', today = localDate()): Promise<Bills> {
  key = { ...key }; checkMonth(key); validateDate(movedTo);
  return withDatabase(name, async db => {
    await openBill(db, key.billId);
    await keepFinishedDays(db, () => db.runAsync('INSERT INTO bill_months(billId,month,movedTo) VALUES(?,?,?) ON CONFLICT(billId,month) DO UPDATE SET movedTo=excluded.movedTo', key.billId, key.month, movedTo), today);
    return readBills(db);
  }, true);
}

/** Puts a month back as it was: the Undo of skip, move and link. null means nothing was noted before. */
export async function restoreBillMonth(key: BillKey, before: BillMonth | null, name = 'bulsa.db', today = localDate()): Promise<Bills> {
  key = { ...key }; before = before && { ...before }; checkMonth(key);
  return withDatabase(name, async db => {
    await keepFinishedDays(db, async () => {
      await db.runAsync('DELETE FROM bill_months WHERE billId=? AND month=?', key.billId, key.month);
      if (before) await db.runAsync('INSERT INTO bill_months(billId,month,movedTo,status,transactionId) VALUES(?,?,?,?,?)', key.billId, key.month, before.movedTo, before.status, before.transactionId);
    }, today);
    return readBills(db);
  }, true);
}

async function readLowAmounts(db: SQLiteDatabase): Promise<LowAmount[]> {
  const rows = await db.getAllAsync<Omit<LowAmount, 'warn'> & { warn: number }>('SELECT walletId,amountCentavos,warn FROM low_amounts ORDER BY rowid');
  return rows.map(row => ({ ...row, warn: row.warn === 1 }));
}

export function getLowAmounts(name = 'bulsa.db'): Promise<LowAmount[]> {
  return withDatabase(name, readLowAmounts);
}

export async function saveLowAmount(low: LowAmount, name = 'bulsa.db'): Promise<LowAmount[]> {
  low = { ...low };
  validateCentavos(low.amountCentavos);
  if (low.amountCentavos < 0) throw new Error('Enter an amount of zero or more.');
  if (typeof low.warn !== 'boolean') throw new Error('Choose whether to warn.');
  return withDatabase(name, async db => {
    if (!await db.getFirstAsync('SELECT id FROM wallets WHERE id=?', low.walletId)) throw new Error('Wallet not found.');
    await db.runAsync('INSERT INTO low_amounts(walletId,amountCentavos,warn) VALUES(?,?,?) ON CONFLICT(walletId) DO UPDATE SET amountCentavos=excluded.amountCentavos,warn=excluded.warn', low.walletId, low.amountCentavos, low.warn ? 1 : 0);
    return readLowAmounts(db);
  }, true);
}
