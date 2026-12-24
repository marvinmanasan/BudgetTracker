// Saving reads the whole ledger once, however many records there are (counted, not timed). The
// checks after the write run on that snapshot, so they must still refuse and roll back everything
// a full second read would, and the saved records must match what was checked.
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { createLoader } = require('./load-typescript.cjs');

(async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'bulsa-data-speed-'));
  const connections = [];
  let reads = 0, inserts = 0;
  const load = createLoader({ 'expo-sqlite': { openDatabaseAsync: async name => {
    const db = new DatabaseSync(path.join(folder, name)); connections.push(db);
    return {
      closeAsync: async () => {},
      execAsync: async sql => db.exec(sql),
      runAsync: async (sql, ...args) => { if (/^INSERT/.test(sql)) inserts++; return db.prepare(sql).run(...args); },
      getAllAsync: async (sql, ...args) => { if (/FROM transactions ORDER BY date/.test(sql)) reads++; return db.prepare(sql).all(...args); },
      getFirstAsync: async (sql, ...args) => db.prepare(sql).get(...args) ?? null,
      withTransactionAsync: async work => { db.exec('BEGIN'); try { await work(); db.exec('COMMIT'); } catch (error) { db.exec('ROLLBACK'); throw error; } },
    };
  } } });
  try {
    const wallets = load('src/storage/wallets.ts'), entries = load('src/storage/transactions.ts');
    const { setTotalBudget } = load('src/storage/total-budget.ts');
    const { deriveBalances } = load('src/lib/ledger.ts');
    const backup = load('src/storage/backup.ts');
    const cash = 'wallet-cash', maya = 'wallet-maya';
    const total = async () => deriveBalances(await wallets.getLedger()).totalCentavos;
    const record = (id, type, amountCentavos, walletId = cash) => ({ id, type, amountCentavos, category: 'Food', date: '2026-12-31', paymentMethod: 'Not specified', walletId });
    async function once(label, work) {
      reads = 0; await work();
      assert.equal(reads, 1, `${label} reads the records once`);
    }
    await wallets.setOpening(cash, 100000);
    await once('An expense', () => entries.saveTransaction(record('e', 'expense', 1000)));
    await once('An income', () => entries.saveTransaction(record('i', 'income', 500)));
    await once('An income that starts a wallet', () => entries.saveTransaction(record('m', 'income', 700, maya)));
    assert.equal(await total(), 100200, 'A wallet started by an income counts from zero');
    await once('An edit', () => entries.updateTransaction(record('e', 'expense', 900)));
    let deleted;
    await once('A deletion', async () => { deleted = await entries.deleteTransaction('e'); });
    await once('An Undo', () => entries.restoreTransaction(deleted));
    await once('A transfer with a fee', () => wallets.recordTransfer({ id: 't', fromWalletId: cash, toWalletId: maya, amountCentavos: 2000, date: '2026-12-31', note: '' }, 'bulsa.db', undefined, { ...record('fee', 'expense', 15), category: 'Transfer Fee' }));
    await once('An adjustment', () => wallets.adjustWallet({ id: 'a', walletId: maya, targetCentavos: 3000, reason: 'Recount', date: '2026-12-31' }));
    await once('Hiding a wallet', () => wallets.setWalletFlags(maya, { hidden: true }));
    await wallets.setWalletFlags(maya, { hidden: false });
    const before = await wallets.getLedger();
    await once('A Total Budget change', () => setTotalBudget({ id: 'b', walletId: cash, targetCentavos: 200000, reason: 'Recount', date: '2026-12-31' }, JSON.stringify(before)));
    assert.equal(await total(), 200000);

    // Amounts past the supported range are still refused after the write, and nothing is kept.
    const saved = JSON.stringify(await wallets.getLedger()), huge = Number.MAX_SAFE_INTEGER;
    const refused = async work => { await assert.rejects(work, /too large|safe range/); assert.equal(JSON.stringify(await wallets.getLedger()), saved, 'A refused save changes nothing'); };
    await refused(() => entries.saveTransaction(record('big', 'income', huge)));
    await refused(() => entries.saveTransaction(record('big', 'income', huge, 'wallet-gcash')));
    await refused(() => entries.updateTransaction(record('i', 'income', huge)));
    await refused(() => entries.restoreTransaction({ ...record('big', 'income', huge), createdAt: null }));

    // Restore sends many rows per statement and gives back the same file.
    for (let i = 0; i < 230; i++) await entries.saveTransaction(record(`n${String(i).padStart(3, '0')}`, i % 2 ? 'expense' : 'income', 100));
    const file = await backup.createFinancialBackup(), signature = backup.financialSignature(file);
    inserts = 0;
    await backup.restoreFinancialBackup(file, signature, () => true);
    assert(inserts <= 20, `Restoring ${file.tables.transactions.length} entries took ${inserts} inserts`);
    assert.equal(backup.financialSignature(await backup.createFinancialBackup()), signature);
    console.log('Data speed checks passed: one ledger read per save, range refusals still roll back, restore in batches.');
  } finally {
    connections.forEach(db => { try { db.close(); } catch {} });
    fs.rmSync(folder, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
