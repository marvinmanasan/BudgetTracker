// The database change counter (src/storage/data-version.ts, bumped in database.ts withDatabase):
// it goes up only when rows really change, so tabs re-read only after a save.
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');
const { createLoader } = require('./load-typescript.cjs');

(async () => {
  const folder = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'bulsa-version-'));
  const connections = [];
  let counterQueries = 0;
  const load = createLoader({ 'expo-sqlite': { openDatabaseAsync: async name => {
    const db = new DatabaseSync(path.join(folder, name)); connections.push(db);
    return {
      closeAsync: async () => {},
      execAsync: async sql => db.exec(sql),
      runAsync: async (sql, ...args) => db.prepare(sql).run(...args),
      getAllAsync: async (sql, ...args) => db.prepare(sql).all(...args),
      getFirstAsync: async (sql, ...args) => {
        if (sql.includes('total_changes()')) counterQueries++;
        return db.prepare(sql).get(...args) ?? null;
      },
      withTransactionAsync: async fn => { db.exec('BEGIN'); try { await fn(); db.exec('COMMIT'); } catch (error) { db.exec('ROLLBACK'); throw error; } },
    };
  } } });
  try {
    const { dataVersion } = load('src/storage/data-version.ts');
    const wallets = load('src/storage/wallets.ts');
    const budgets = load('src/storage/budgets.ts');
    await wallets.getLedger(); // opens and migrates the database
    const afterSetup = dataVersion();
    counterQueries = 0;
    await wallets.getLedger(); await wallets.getLedger();
    assert.equal(dataVersion(), afterSetup, 'Reads never move the counter');
    assert.equal(counterQueries, 0, 'Read-only ledger loads skip change-counter queries');
    await wallets.createWallet({ id: 'travel', name: 'Travel', openingCentavos: 2500, included: true });
    assert.equal(dataVersion(), afterSetup + 1, 'A real write moves the counter once');
    assert.equal(counterQueries, 2, 'Writes still compare the change counter before and after');
    const beforeNoop = dataVersion();
    await load('src/storage/database.ts').withDatabase('bulsa.db', db => db.runAsync('DELETE FROM wallets WHERE id=?', 'missing'), true);
    assert.equal(dataVersion(), beforeNoop, 'A no-op inside a write transaction keeps the counter');
    // No limit this month and none last month: the INSERT OR IGNORE inserts nothing.
    assert.equal(await budgets.ensureMonthlyLimit('2026-12'), null);
    assert.equal(dataVersion(), beforeNoop, 'A write that changes no rows does not mark data as changed');
    console.log('Data version checks passed: reads keep the counter, real writes bump it once, no-op writes do not.');
  } finally {
    connections.forEach(db => { try { db.close(); } catch {} });
    fs.rmSync(folder, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
