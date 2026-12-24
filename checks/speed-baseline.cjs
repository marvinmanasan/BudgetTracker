// How long the everyday reads and saves take with many records. The printed numbers are for
// comparing versions on one computer; a phone is slower. The limits only catch a serious
// slowdown, so a busy CI machine still passes.
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { performance } = require('node:perf_hooks');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { createLoader } = require('./load-typescript.cjs');
const RUNS = 7, LIMIT_MS = 5000;

(async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'bulsa-speed-baseline-'));
  const connections = [], opened = new Map();
  const load = createLoader({ 'expo-sqlite': { openDatabaseAsync: async name => {
    const db = new DatabaseSync(path.join(folder, name)); connections.push(db); opened.set(name, db);
    return {
      closeAsync: async () => {},
      execAsync: async sql => db.exec(sql),
      runAsync: async (sql, ...args) => db.prepare(sql).run(...args),
      getAllAsync: async (sql, ...args) => db.prepare(sql).all(...args),
      getFirstAsync: async (sql, ...args) => db.prepare(sql).get(...args) ?? null,
      withTransactionAsync: async work => { db.exec('BEGIN'); try { await work(); db.exec('COMMIT'); } catch (error) { db.exec('ROLLBACK'); throw error; } },
    };
  } } });
  try {
    const wallets = load('src/storage/wallets.ts'), { saveTransaction } = load('src/storage/transactions.ts');
    const { deriveBalances } = load('src/lib/ledger.ts');
    async function middle(work) {
      const times = [];
      for (let run = 0; run < RUNS; run++) { const start = performance.now(); await work(run); times.push(performance.now() - start); }
      return times.sort((a, b) => a - b)[RUNS >> 1];
    }
    for (const count of [1000, 10000]) {
      const name = `speed-${count}.db`;
      await wallets.setOpening('wallet-cash', 100000000, name);
      const db = opened.get(name), insert = db.prepare("INSERT INTO transactions(id,type,amountCentavos,category,date,paymentMethod,walletId,createdAt) VALUES(?,?,?,'Food',?,'Not specified','wallet-cash','2026-12-01T00:00:00.000Z')");
      db.exec('BEGIN');
      for (let i = 0; i < count; i++) insert.run(`entry-${i}`, i % 4 ? 'expense' : 'income', 100 + i % 900, `${2024 + i % 3}-${String(1 + i % 12).padStart(2, '0')}-${String(1 + i % 28).padStart(2, '0')}`);
      db.exec('COMMIT');
      const ledger = await wallets.getLedger(name);
      assert.equal(ledger.transactions.length, count);
      const times = {
        'full read': await middle(() => wallets.getLedger(name)),
        balances: await middle(() => deriveBalances(ledger)),
        'one save': await middle(run => saveTransaction({ id: `new-${run}`, type: 'expense', amountCentavos: 100, category: 'Food', date: '2026-12-15', paymentMethod: 'Not specified', walletId: 'wallet-cash' }, name)),
      };
      console.log(`${count} records: ${Object.entries(times).map(([label, ms]) => `${label} ${ms.toFixed(1)} ms`).join(', ')} (middle of ${RUNS} runs)`);
      for (const [label, ms] of Object.entries(times)) assert(ms < LIMIT_MS, `${label} with ${count} records took ${ms.toFixed(0)} ms`);
    }
    console.log('Speed baseline checks passed.');
  } finally {
    connections.forEach(db => { try { db.close(); } catch {} });
    fs.rmSync(folder, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
