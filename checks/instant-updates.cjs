// A save hands back the records as saved, so the new total shows at once instead of after a full
// re-read. That copy must be exactly what a read gives, and the database still has the last word.
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { createLoader } = require('./load-typescript.cjs');
const tick = () => new Promise(resolve => setImmediate(resolve));

(async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'bulsa-instant-updates-'));
  const connections = [];
  let reads = 0, failCommit = false;
  // Expo returns plain objects; Node's rows have no prototype, so copy them before comparing.
  const plain = row => row ? { ...row } : null;
  const load = createLoader({ react: { useSyncExternalStore: (_subscribe, snapshot) => snapshot() }, 'expo-sqlite': { openDatabaseAsync: async name => {
    const db = new DatabaseSync(path.join(folder, name)); connections.push(db);
    return {
      closeAsync: async () => {},
      execAsync: async sql => db.exec(sql),
      runAsync: async (sql, ...args) => db.prepare(sql).run(...args),
      getAllAsync: async (sql, ...args) => { if (/FROM transactions ORDER BY date/.test(sql)) reads++; return db.prepare(sql).all(...args).map(plain); },
      getFirstAsync: async (sql, ...args) => plain(db.prepare(sql).get(...args)),
      withTransactionAsync: async work => { db.exec('BEGIN'); try { await work(); if (failCommit) throw new Error('Disk full'); db.exec('COMMIT'); } catch (error) { db.exec('ROLLBACK'); throw error; } },
    };
  } } });
  const idle = [];
  globalThis.requestIdleCallback = work => idle.push(work);
  try {
    const wallets = load('src/storage/wallets.ts'), entries = load('src/storage/transactions.ts');
    const { createSharedResource } = load('src/hooks/shared-store.ts');
    const { dataVersion } = load('src/storage/data-version.ts');
    const cash = 'wallet-cash', maya = 'wallet-maya';
    const record = (id, type, amountCentavos, more = {}) => ({ id, type, amountCentavos, category: 'Food', date: '2026-12-15', paymentMethod: 'Not specified', walletId: cash, ...more });
    async function matches(label, work) {
      const saved = await work();
      assert.deepEqual(saved, await wallets.getLedger(), `${label}: the returned records equal a fresh read`);
      return saved;
    }

    // (a) Every kind of save, with dates and IDs that land at the start, middle and end of the list.
    await wallets.setOpening(cash, 100000);
    await matches('Add expense', () => entries.saveTransaction(record('m', 'expense', 1000)));
    await matches('Add with a note, same date, higher ID', () => entries.saveTransaction(record('z', 'expense', 100, { note: 'Lunch' })));
    await matches('Add with the same date, lower ID', () => entries.saveTransaction(record('a', 'expense', 100)));
    await matches('Add income on an older date', () => entries.saveTransaction(record('old', 'income', 500, { date: '2026-11-01' })));
    await matches('Add income on a newer date', () => entries.saveTransaction(record('new', 'income', 500, { date: '2026-12-20', createdAt: '2026-12-20T01:02:03.000Z' })));
    const started = await matches('Income that starts a wallet', () => entries.saveTransaction(record('first-maya', 'income', 700, { walletId: maya })));
    assert(started.changes.find(change => change.walletId === maya).createdAt, 'The new starting balance has its saved time');
    await matches('Edit the amount, with a stray field', () => entries.updateTransaction({ ...record('m', 'expense', 900), createdAt: '2020-01-01T00:00:00.000Z', extra: true }));
    await matches('Edit to a changed date', () => entries.updateTransaction(record('m', 'expense', 900, { date: '2026-12-31', note: 'Moved' })));
    const { record: removed, ledger } = await entries.deleteTransactionWithLedger('m');
    assert.equal(removed.id, 'm');
    assert.deepEqual(ledger, await wallets.getLedger(), 'Delete: the returned records equal a fresh read');
    assert.equal(ledger.activityOrder.some(row => row.recordId === 'm'), false);
    await matches('Undo', () => entries.restoreTransaction(removed));
    await matches('Undo of an entry without a wallet', () => entries.restoreTransaction(record('legacy', 'income', 100, { walletId: null, createdAt: null })));
    assert.equal((await entries.deleteTransaction('legacy')).id, 'legacy', 'deleteTransaction still gives the deleted entry');

    // (b) A failed save, refused or lost at commit, returns nothing and changes nothing.
    const before = await wallets.getLedger();
    const failing = [
      () => entries.saveTransaction(record('x', 'expense', 100)), () => entries.saveTransaction(record('x', 'income', 100, { walletId: 'wallet-gcash' })),
      () => entries.updateTransaction(record('m', 'expense', 1)), () => entries.deleteTransactionWithLedger('m'), () => entries.restoreTransaction({ ...removed, id: 'x' }),
    ];
    failCommit = true;
    for (const work of failing) await assert.rejects(work, /Disk full/);
    failCommit = false;
    await assert.rejects(entries.saveTransaction(record('x', 'expense', 99999999)), /Not enough/);
    assert.deepEqual(await wallets.getLedger(), before);

    // (c) The shared copy: put shows once, wins over older reads, and is still checked afterwards.
    let answer = { n: 1 }, asked = 0, hold = null;
    const store = createSharedResource(() => { asked++; const value = { ...answer }; return hold ? new Promise(resolve => hold.push(() => resolve(value))) : Promise.resolve(value); }, 'x');
    let heard = 0; store.subscribe(() => heard++);
    await store.preload(); heard = 0; asked = 0;
    const saved = { n: 2 };
    hold = []; const older = store.refresh();
    store.put(saved);
    assert.equal(store.get().data, saved); assert.equal(heard, 1, 'put tells screens once');
    hold[0](); await older;
    assert.equal(store.get().data, saved, 'An older read that finishes later never replaces a saved copy');
    assert.equal(heard, 1);
    hold = null; answer = { n: 2 };
    const version = dataVersion(); await store.refreshIfStale();
    assert.equal(dataVersion(), version); assert.equal(asked, 2, 'The next look re-reads, although no write happened since');
    assert.equal(heard, 1, 'An equal re-read redraws nothing'); assert.equal(store.get().data, saved, 'and keeps the same object');
    await store.refreshIfStale(); assert.equal(asked, 2, 'Checked once, then fresh');
    store.put({ n: 3 }); answer = { n: 4 }; await store.refreshIfStale();
    assert.deepEqual(store.get().data, { n: 4 }, 'The database wins over a different copy');
    // An older read still running must not stand in for the check, before or after it ends.
    hold = []; const stuck = store.refresh(); store.put({ n: 5 }); answer = { n: 6 };
    const check = store.refreshIfStale(); assert.equal(hold.length, 2, 'The check is a new read'); hold[1](); await check; hold[0](); await stuck;
    assert.deepEqual(store.get().data, { n: 6 });
    // put clears an error, and works before any read has finished.
    hold = null; let broken = true;
    const failed = createSharedResource(async () => { if (broken) throw new Error('Disk busy'); return 1; }, 'x');
    await failed.refresh(); assert.equal(failed.get().error, 'Disk busy');
    failed.put(1); assert.deepEqual(failed.get(), { data: 1, loaded: true, error: '', loading: false });

    // Delete and Undo show the new records before any read; the check waits until the app is idle.
    const { ledgerResource } = load('src/hooks/ledger-store.ts');
    const undo = load('src/hooks/use-transaction-undo.ts').useTransactionUndo();
    await ledgerResource.preload();
    const shown = () => ledgerResource.get().data;
    reads = 0; assert.equal(await undo.remove(shown().transactions.find(item => item.id === 'm')), true);
    assert.equal(shown().transactions.some(item => item.id === 'm'), false, 'Deleted at once');
    assert.equal(reads, 1, 'Only the save itself read the records');
    assert.equal(idle.length, 1); const afterDelete = shown(); idle.pop()(); await tick(); await wallets.getLedger();
    assert.equal(reads, 3, 'The idle check read the database'); assert.equal(shown(), afterDelete, 'and changed nothing');
    failCommit = true; assert.equal(await undo.undo(), false); failCommit = false;
    assert.equal(shown(), afterDelete, 'A failed Undo shows nothing new'); assert.equal(idle.length, 0);
    assert.equal(await undo.undo(), true);
    assert.equal(shown().transactions.some(item => item.id === 'm'), true, 'Undo shows at once'); assert.equal(idle.length, 1);
    console.log('Instant update checks passed: saves return exactly what a read gives, failures return nothing, saved copies show once and are checked against the database.');
  } finally {
    connections.forEach(db => { try { db.close(); } catch {} });
    fs.rmSync(folder, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
