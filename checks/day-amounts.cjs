// A finished day keeps the amount it had: a later change of a bill or a limit counts from that day on.
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { createLoader } = require('./load-typescript.cjs');
const plain = row => row ? { ...row } : null;
const files = new Map();
let failInsert = false;
const load = createLoader({ 'expo-sqlite': { openDatabaseAsync: async name => {
  const db = new DatabaseSync(':memory:'); files.set(name, db);
  return {
    closeAsync: async () => {}, execAsync: async sql => db.exec(sql),
    runAsync: async (sql, ...args) => { if (failInsert && /INTO day_amounts/.test(sql)) throw new Error('disk full'); return db.prepare(sql).run(...args); },
    getAllAsync: async (sql, ...args) => db.prepare(sql).all(...args).map(plain), getFirstAsync: async (sql, ...args) => plain(db.prepare(sql).get(...args)),
    withTransactionAsync: async work => { db.exec('BEGIN'); try { await work(); db.exec('COMMIT'); } catch (error) { db.exec('ROLLBACK'); throw error; } },
  };
} } });
const bills = load('src/storage/bills.ts'), budgets = load('src/storage/budgets.ts'), limits = load('src/storage/spending-limits.ts'), plans = load('src/storage/budget-periods.ts');
const { deleteTransaction, restoreTransaction, saveTransaction, updateTransaction } = load('src/storage/transactions.ts'), { setOpening, getLedger } = load('src/storage/wallets.ts'), { getDayAmounts } = load('src/storage/day-amounts.ts');
const { createFinancialBackup, financialSignature, restoreFinancialBackup } = load('src/storage/backup.ts'), { applyReset, getResetPreview } = load('src/storage/selective-reset.ts');
const { deleteSelectedTransactions } = load('src/storage/selected-deletion.ts'), { previewSelectedDeletion } = load('src/lib/selected-deletion.ts');
const { threadIndex, dayState } = load('src/lib/thread.ts');

const net = { id: 'net', name: 'Internet', amountCentavos: 150055, category: 'Bills', walletId: null, dueDay: 28, remind: true }, key = { billId: 'net', month: '2026-12' };
const spend = (id, day, amountCentavos, more = {}) => ({ id, type: 'expense', amountCentavos, category: 'Food', date: `2026-12-${day}`, paymentMethod: 'Not specified', walletId: 'wallet-cash', ...more });
const today = '2026-12-27';
let count = 0;
// December: ₱3,100, one bill of ₱1,500.55, so ₱51.59 a day. ₱25 was spent on the 26th, ₱60 on the 25th.
async function fresh(limit = 310000) {
  const db = `day-${count++}`;
  await setOpening('wallet-cash', 9000000, db);
  if (limit) await budgets.setMonthlyLimit('2026-12', limit, null, db, '2026-12-01');
  await bills.addBill(net, db, '2026-12-01');
  await saveTransaction(spend('a', '20', 100), db); await saveTransaction(spend('b', '25', 6000), db); await saveTransaction(spend('c', '26', 2500), db);
  const index = async () => threadIndex(await getLedger(db), [], [], {
    rules: await limits.getSpendingLimits(db), periods: await plans.getBudgetPeriods(db), monthlyLimits: await budgets.getMonthlyLimits(db), bills: await bills.getBills(db), keptAmounts: await getDayAmounts(db) });
  const see = async (day, now = today) => { const thread = await index(); return [dayState(thread, `2026-12-${day}`, now), thread.leftOn(`2026-12-${day}`)]; };
  return { db, see };
}
async function atNoon(date, work) {
  const real = Date; global.Date = class extends real { constructor(...args) { super(...(args.length ? args : [`${date}T04:00:00Z`])); } static now() { return real.parse(`${date}T04:00:00Z`); } };
  try { return await work(); } finally { global.Date = real; }
}
const STAR = ['star', 2659], OVER = ['sewn', -841];

(async () => {
  const weekly = { id: 'w', cadence: 'Weekly', startDate: today, endDate: null, limitCentavos: 7000, allocations: '[]' };
  const custom = { id: 'c', cadence: 'Custom', startDate: '2026-12-20', endDate: '2026-12-31', limitCentavos: 1200, allocations: '[]' };
  const plan = { id: 'p', title: 'Plan', startDate: '2026-12-20', endDate: '2026-12-31', limitCentavos: 1200 };
  for (const [name, change, todayLeft] of [
    ['a dearer bill', db => bills.updateBill({ ...net, amountCentavos: 300000 }, db, today), 322],
    ['a cheaper bill', db => bills.updateBill({ ...net, amountCentavos: 50000 }, db, today), 8387],
    ['another due day', db => bills.updateBill({ ...net, dueDay: 5 }, db, today), 10000],
    ['a skipped month', db => bills.skipBill(key, db, today), 10000],
    ['a moved month', db => bills.moveBill(key, '2027-01-02', db, today), 10000],
    ['a lower limit', db => budgets.setMonthlyLimit('2026-12', 200000, 310000, db, today), 1611],
    ['a higher limit', db => budgets.setMonthlyLimit('2026-12', 620000, 310000, db, today), 15159],
    ['a deleted limit', db => budgets.deleteMonthlyLimit('2026-12', 310000, db, today), null],
    ['a new weekly limit', db => limits.saveSpendingLimit(weekly, undefined, db, null, today), 7000],
    ['a custom limit over past days', db => limits.saveSpendingLimit(custom, undefined, db, null, today), 0],
    ['a plan over past days', db => plans.saveBudgetPeriod(plan, undefined, db, today), 0],
    ['a payment of another amount', db => saveTransaction(spend('pay', '27', 250000), db, key), 1935],
  ]) {
    const { db, see } = await fresh();
    await atNoon(today, () => change(db));
    assert.deepEqual(await see('26'), STAR, `${name}: a finished day keeps its star`);
    assert.deepEqual(await see('25'), OVER, `${name}: a day over its budget gets no star`);
    assert.equal((await see('27'))[1], todayLeft, `${name}: counts from today`);
    assert((await getDayAmounts(db)).every(row => row.date < today && row.date >= '2026-12-20'), `${name}: only finished days since the first record`);
  }

  // An expense that paid a bill moves the amount of the whole month, so changing it later also leaves finished days alone.
  for (const [name, change, left] of [
    ['a dearer payment', db => updateTransaction(spend('pay', '20', 300055), db), 320],
    ['a payment of another month', db => updateTransaction(spend('pay', '20', 100055, { date: '2026-11-30' }), db), 10000],
    ['a deleted payment', db => deleteTransaction('pay', db), 5159],
    ['a deleted and restored payment', async db => restoreTransaction(await deleteTransaction('pay', db), db), 6772],
    ['a payment deleted in Select', async db => deleteSelectedTransactions(['pay'], previewSelectedDeletion(await getLedger(db), ['pay']).signature, db), 5159],
  ]) {
    const { db, see } = await fresh();
    // Paid at ₱1,000.55 while the 20th was today, so the days after it had ₱67.72.
    await atNoon('2026-12-20', () => saveTransaction(spend('pay', '20', 100055), db, key));
    const before = [await see('26'), await see('20')]; assert.deepEqual(before[0], ['star', 4272]);
    await atNoon(today, () => change(db));
    assert.deepEqual([await see('26'), await see('20')], before, `${name}: finished days stay as they were`);
    assert.equal((await see('27'))[1], left, `${name}: counts from today`);
  }
  // An ordinary expense saves no amounts.
  { const { db } = await fresh(); await updateTransaction(spend('b', '25', 7000), db); await deleteTransaction('b', db); assert.deepEqual(await getDayAmounts(db), []); }

  // Own records still count, also on days without one.
  { const { db, see } = await fresh();
    await budgets.setMonthlyLimit('2026-12', 1000000, 310000, db, today);
    await saveTransaction(spend('late', '26', 4000), db); assert.deepEqual(await see('26'), ['sewn', -1341], 'An expense added late can still take the star');
    await saveTransaction(spend('gap', '23', 5159), db); assert.deepEqual(await see('23'), ['star', 0], 'A late entry on an empty day uses the old amount');
  }
  // The first amount stays, and days between two changes keep the amount of their time.
  { const { db, see } = await fresh();
    await budgets.setMonthlyLimit('2026-12', 620000, 310000, db, '2026-12-26');
    await budgets.setMonthlyLimit('2026-12', 0, 620000, db, today);
    assert.deepEqual(await see('25'), OVER); assert.deepEqual(await see('26'), ['star', 12659]); assert.equal((await see('27'))[1], 0);
    // Undo of a skip, and correcting a typing mistake, leave finished days alone too.
    await bills.skipBill(key, db, today); await bills.restoreBillMonth(key, null, db, today);
    await budgets.setMonthlyLimit('2026-12', 310000, 0, db, today);
    assert.deepEqual(await see('26'), ['star', 12659]);
  }
  // A first limit counts for the days before it, as always. Nothing is made up for them.
  { const { db, see } = await fresh(0);
    await budgets.setMonthlyLimit('2026-12', 310000, null, db, today);
    assert.deepEqual(await getDayAmounts(db), []); assert.deepEqual(await see('26'), STAR);
    // Changes that move no amount save nothing.
    await bills.updateBill({ ...net, name: 'Wifi', remind: false }, db, today); await budgets.setMonthlyLimit('2026-12', 310000, 310000, db, today);
    assert.deepEqual(await getDayAmounts(db), []);
  }
  // One write: when the amounts cannot be saved, the change is not saved either.
  { const { db, see } = await fresh();
    failInsert = true; await assert.rejects(bills.updateBill({ ...net, amountCentavos: 1 }, db, today), /disk full/); failInsert = false;
    assert.equal((await bills.getBills(db)).bills[0].amountCentavos, 150055); assert.deepEqual(await see('26'), STAR);
  }
  // A backup keeps them; a full reset clears them.
  { const { db, see } = await fresh(), other = (await fresh()).db;
    await bills.updateBill({ ...net, amountCentavos: 300000 }, db, today);
    const kept = await getDayAmounts(db), backup = await createFinancialBackup(db); assert.equal(kept.length, 7);
    await restoreFinancialBackup(backup, financialSignature(await createFinancialBackup(other)), () => true, other);
    assert.deepEqual(await getDayAmounts(other), kept); assert.deepEqual(await see('26'), STAR);
    const all = { scope: 'all', kinds: { expenses: true, income: true, transfers: true, adjustments: true }, resetStartingBalances: true };
    await applyReset(all, (await getResetPreview(all, db)).signature, db); assert.deepEqual(await getDayAmounts(db), []);
  }
  // Ten years of records, and one from year 1: still quick, and only days with records that far back.
  { const { db } = await fresh(), raw = files.get(db), add = raw.prepare("INSERT INTO transactions VALUES(?,'expense',100,'Food',?,'Cash',NULL,'wallet-cash',NULL)");
    raw.exec('BEGIN'); for (let i = 0; i < 10000; i++) add.run(`t${i}`, new Date(Date.UTC(2016, 11, 28) + Math.floor(i * 0.3652) * 86400000).toISOString().slice(0, 10)); add.run('first', '0001-01-01'); raw.exec('COMMIT');
    await limits.saveSpendingLimit({ ...weekly, startDate: '0001-01-01' }, undefined, db, null, today);
    const start = performance.now(); await limits.saveSpendingLimit({ ...weekly, startDate: '0001-01-01', limitCentavos: 14000 }, { ...weekly, startDate: '0001-01-01' }, db, null, today);
    const ms = performance.now() - start, rows = (await getDayAmounts(db)).length;
    assert(ms < 1000, `Took ${ms} ms`); assert(rows > 3000 && rows < 4100, String(rows));
    console.log(`Day amount checks passed. Changing a limit over ${rows} finished days and 10,000 records: ${ms.toFixed(0)} ms.`);
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
