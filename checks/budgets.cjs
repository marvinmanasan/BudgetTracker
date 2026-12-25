const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createLoader } = require('./load-typescript.cjs');

async function main() {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'bulsa-month-limits-'));
  const connections = new Set();
  let failMigration = false;
  let failSave = false;
  let failRead = false;
  let transactions = 0; // write transactions opened
  const fresh = () => createLoader({ 'expo-sqlite': { openDatabaseAsync: async name => {
    const db = new DatabaseSync(path.join(folder, name));
    connections.add(db);
    return {
      execAsync: async sql => {
        db.exec(sql);
        if (failMigration && sql.includes('CREATE TABLE') && sql.includes('monthly_limits')) throw Error('month migration interrupted');
      },
      runAsync: async (sql, ...params) => {
        const result = db.prepare(sql).run(...params);
        if (failSave && sql.includes('monthly_limits')) throw Error('limit save interrupted');
        return result;
      },
      getFirstAsync: async (sql, ...params) => {
        if (failRead && sql.includes('monthly_limits')) throw Error('limit read failed');
        return db.prepare(sql).get(...params) ?? null;
      },
      getAllAsync: async (sql, ...params) => {
        if (failRead && sql.includes('monthly_limits')) throw Error('limit read failed');
        return db.prepare(sql).all(...params);
      },
      closeAsync: async () => { db.close(); connections.delete(db); },
      withTransactionAsync: async work => {
        transactions++;
        db.exec('BEGIN');
        try { await work(); db.exec('COMMIT'); }
        catch (error) { db.exec('ROLLBACK'); throw error; }
      },
    };
  } } });
  const filename = path.join(folder, 'legacy.db');
  function legacySnapshot(db) {
    return JSON.stringify(['transactions', 'wallets', 'balance_changes', 'transfers', 'custom_choices'].map(table =>
      [table, db.prepare(`SELECT * FROM ${table} ORDER BY id`).all().map(row=>{if(!('icon' in row))return row;if(row.icon!==null)throw new Error('Migrated custom choice must have no icon');const {icon,previousNames,...rest}=row;if(previousNames!=null)throw new Error('Migrated custom choice must have no earlier names');return rest;})]));
  }
  try {
    // Independent v2 fixture: removing/reseeding a wallet or altering history must fail preservation.
    const legacy = new DatabaseSync(filename);
    legacy.exec(`
      CREATE TABLE wallets(id TEXT PRIMARY KEY NOT NULL,name TEXT NOT NULL,nameKey TEXT NOT NULL UNIQUE,included INTEGER NOT NULL,hidden INTEGER NOT NULL,createdAt TEXT,updatedAt TEXT);
      CREATE TABLE transactions(id TEXT PRIMARY KEY NOT NULL,type TEXT NOT NULL,amountCentavos INTEGER NOT NULL,category TEXT NOT NULL,date TEXT NOT NULL,paymentMethod TEXT NOT NULL,note TEXT,walletId TEXT REFERENCES wallets(id));
      CREATE TABLE balance_changes(id TEXT PRIMARY KEY NOT NULL,walletId TEXT NOT NULL REFERENCES wallets(id),kind TEXT NOT NULL,deltaCentavos INTEGER NOT NULL,date TEXT NOT NULL,reason TEXT NOT NULL,targetCentavos INTEGER,createdAt TEXT);
      CREATE UNIQUE INDEX one_opening_per_wallet ON balance_changes(walletId) WHERE kind='opening';
      CREATE TABLE transfers(id TEXT PRIMARY KEY NOT NULL,fromWalletId TEXT NOT NULL REFERENCES wallets(id),toWalletId TEXT NOT NULL REFERENCES wallets(id),amountCentavos INTEGER NOT NULL,date TEXT NOT NULL,note TEXT NOT NULL,createdAt TEXT);
      CREATE TABLE custom_choices(id TEXT PRIMARY KEY,kind TEXT,name TEXT,nameKey TEXT);
      INSERT INTO wallets VALUES('custom','Renamed bank','renamed bank',0,1,'2026-01-01','2026-11-11'),('wallet-cash','Cash','cash',1,0,'2026-01-01','2026-01-01');
      INSERT INTO transactions VALUES('general','expense',123,'Special food','2026-11-01','Custom method','Preserve me',NULL),('assigned','income',456,'Gift','2026-11-02','Bank',NULL,'custom');
      INSERT INTO balance_changes VALUES('opening','custom','opening',1000,'2026-10-01','Starting balance',1000,'2026-10-01'),('adjustment','custom','adjustment',-20,'2026-11-02','Counted',1436,'2026-11-02');
      INSERT INTO transfers VALUES('transfer','custom','wallet-cash',100,'2026-11-03','Keep transfer','2026-11-03');
      INSERT INTO custom_choices VALUES('choice','expense','Special food','special food');
      PRAGMA user_version=2;
    `);
    const before = legacySnapshot(legacy);
    legacy.close();
    let load = fresh();
    let database = load('src/storage/database.ts');
    const migrated = await database.openDatabase('legacy.db');
    assert.equal((await migrated.getFirstAsync('PRAGMA user_version')).user_version, 17, 'v2 financial database upgrades through Cash assignment and Activity metadata schema');
    assert.deepEqual(await migrated.getAllAsync('SELECT * FROM monthly_limits'), [], 'migration never invents a budget');
    const migratedRows = JSON.parse(before);
    for (const row of migratedRows[0][1]) row.createdAt = null;
    migratedRows[0][1].find(row => row.id === 'general').walletId = 'wallet-cash';
    const afterCashMigration = JSON.stringify(migratedRows);
    let inspect = new DatabaseSync(filename);
    assert.equal(legacySnapshot(inspect), afterCashMigration, 'v2 history stays exact apart from assigning unassigned entries to Cash');
    inspect.close();
    await migrated.closeAsync();

    // A failed post-DDL setup must roll back both version and table, then retry the same loader.
    inspect = new DatabaseSync(filename);
    inspect.exec('DROP TABLE budget_periods; ALTER TABLE savings_goals DROP COLUMN deadline; DROP TABLE monthly_limits; DROP TRIGGER activity_transactions_added; DROP TRIGGER activity_transfers_added; DROP TRIGGER activity_changes_added; DROP TRIGGER activity_transfers_removed; DROP TRIGGER activity_changes_removed; DROP TABLE activity_order; PRAGMA user_version=2');
    inspect.close();
    load = fresh(); database = load('src/storage/database.ts');
    failMigration = true;
    await assert.rejects(database.openDatabase('legacy.db'), /migration interrupted/);
    inspect = new DatabaseSync(filename);
    assert.equal(inspect.prepare('PRAGMA user_version').get().user_version, 2);
    assert.equal(inspect.prepare("SELECT name FROM sqlite_master WHERE name='monthly_limits'").get(), undefined);
    assert.equal(legacySnapshot(inspect), afterCashMigration);
    inspect.close();
    failMigration = false;
    await database.openDatabase('legacy.db');

    assert.ok(fs.existsSync('src/storage/budgets.ts'), 'month-limit persistence API must exist');
    let budgets = load('src/storage/budgets.ts');
    assert.equal(await budgets.getMonthlyLimit('2026-11'), null);
    await budgets.setMonthlyLimit('2026-11', 123, null);
    assert.equal(JSON.stringify(await budgets.getMonthlyLimits()), JSON.stringify([{ month: '2026-11', limitCentavos: 123 }]));
    assert.equal(await budgets.getMonthlyLimit('2026-11', 'legacy.db'), null, 'absence is distinct from explicit zero');
    await budgets.setMonthlyLimit('2026-11', 50000, null, 'legacy.db');
    await budgets.setMonthlyLimit('2026-10', 70000, null, 'legacy.db');
    await budgets.setMonthlyLimit('2026-11', 0, 50000, 'legacy.db');
    await budgets.setMonthlyLimit('0001-01', 1, null, 'legacy.db');
    await budgets.setMonthlyLimit('9999-12', Number.MAX_SAFE_INTEGER, null, 'legacy.db');
    assert.equal(await budgets.getMonthlyLimit('2026-11', 'legacy.db'), 0);
    assert.equal(await budgets.getMonthlyLimit('2026-12', 'legacy.db'), null, 'new months are not silently copied');
    const expected = [
      { month: '9999-12', limitCentavos: Number.MAX_SAFE_INTEGER },
      { month: '2026-11', limitCentavos: 0 },
      { month: '2026-10', limitCentavos: 70000 },
      { month: '0001-01', limitCentavos: 1 },
    ];
    assert.equal(JSON.stringify(await budgets.getMonthlyLimits('legacy.db')), JSON.stringify(expected), 'upsert updates only one month and results descend');
    for (const month of ['', '2026-1', '2026-00', '2026-13', '0000-01', '10000-01', ' 2026-11', '2026-11 ', '2026-11-01', "2026-11'); DROP TABLE wallets;--", null, 202611]) {
      await assert.rejects(budgets.getMonthlyLimit(month, 'legacy.db'), /month/i);
      await assert.rejects(budgets.setMonthlyLimit(month, 1, null, 'legacy.db'), /month/i);
    }
    for (const amount of [-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '100', null, undefined]) {
      await assert.rejects(budgets.setMonthlyLimit('2026-11', amount, 0, 'legacy.db'), /limit|centavos|integer/i);
    }
    failSave = true;
    await assert.rejects(budgets.setMonthlyLimit('2026-11', 999, 0, 'legacy.db'), /save interrupted/);
    failSave = false;
    assert.equal(await budgets.getMonthlyLimit('2026-11', 'legacy.db'), 0, 'interrupted write rolls back');
    failRead = true;
    await assert.rejects(budgets.getMonthlyLimit('2026-11', 'legacy.db'), /read failed/);
    await assert.rejects(budgets.getMonthlyLimits('legacy.db'), /read failed/);
    failRead = false;
    assert.equal(JSON.stringify(await budgets.getMonthlyLimits('legacy.db')), JSON.stringify(expected));
    assert.equal(await budgets.getMonthlyLimit('2026-11', 'isolated.db'), null);
    await budgets.setMonthlyLimit('2026-11', 9, null, 'isolated.db');
    assert.equal(await budgets.getMonthlyLimit('2026-11', 'legacy.db'), 0);
    inspect = new DatabaseSync(filename);
    assert.equal(legacySnapshot(inspect), afterCashMigration, 'month updates never alter ledger rows or choices');
    inspect.close();
    for (const db of connections) db.close();
    connections.clear();
    load = fresh(); budgets = load('src/storage/budgets.ts');
    assert.equal(JSON.stringify(await budgets.getMonthlyLimits('legacy.db')), JSON.stringify(expected), 'settings persist after real disk reopen');
    console.log('Monthly limit SQLite checks passed: v2 preservation, migration rollback/retry, zero vs absent, month validation, safe-centavo limits, upsert/order, save rollback, read errors, isolation and reopen.');
    await budgets.setMonthlyLimit('2026-12',0,null,'copy.db');
    assert.equal(await budgets.ensureMonthlyLimit('2027-01','copy.db'),0);
    await budgets.setMonthlyLimit('2027-01',5000,0,'copy.db');
    assert.equal(await budgets.ensureMonthlyLimit('2027-01','copy.db'),5000);
    // Calls that change nothing never open a write transaction; a real copy opens exactly one.
    await budgets.setMonthlyLimit('2026-12', 5000, null, 'count.db');
    transactions = 0;
    assert.equal(await budgets.ensureMonthlyLimit('2026-11','count.db'),null, 'A later limit is never copied back');
    assert.equal(transactions, 0, 'Nothing to copy is a plain read');
    assert.equal(await budgets.ensureMonthlyLimit('2027-01','count.db'),5000, 'The previous month is still copied');
    assert.equal(transactions, 1, 'Only a real copy writes');
    assert.equal(await budgets.ensureMonthlyLimit('2027-01','count.db'),5000);
    assert.equal(transactions, 1, 'An existing limit is a plain read');
    // Months in which Bulsa was not opened do not lose the limit, and stay empty themselves.
    assert.equal(await budgets.ensureMonthlyLimit('2027-04','count.db'),5000, 'The last limit carries over skipped months');
    assert.equal(await budgets.getMonthlyLimit('2027-03','count.db'),null);
    await budgets.deleteMonthlyLimit('2027-04', 5000, 'count.db');
    for (const month of ['2027-04','2027-05','2027-08']) assert.equal(await budgets.ensureMonthlyLimit(month,'count.db'),null, 'A limit deleted later than the last one set is not brought back');
    await assert.rejects(budgets.deleteMonthlyLimit('2027-01', 0, 'copy.db'), /changed/i);
    await budgets.deleteMonthlyLimit('2027-01', 5000, 'copy.db');
    assert.equal(await budgets.ensureMonthlyLimit('2027-01', 'copy.db'), null, 'A deleted limit stays deleted with a preceding limit');
    const backup = load('src/storage/backup.ts');
    const snapshot = await backup.createFinancialBackup('copy.db');
    assert.equal(snapshot.tables.removed_monthly_limits[0].month, '2027-01');
    const empty = await backup.createFinancialBackup('restored-copy.db');
    await backup.restoreFinancialBackup(snapshot, backup.financialSignature(empty), () => true, 'restored-copy.db');
    assert.equal(await budgets.ensureMonthlyLimit('2027-01', 'restored-copy.db'), null);
    await budgets.setMonthlyLimit('2027-01', 9000, null, 'copy.db');
    assert.equal(await budgets.ensureMonthlyLimit('2027-01', 'copy.db'), 9000);
    assert.equal((await backup.createFinancialBackup('copy.db')).tables.removed_monthly_limits.length, 0);

    // Optimistic lock: a save only lands when the stored limit still matches what the form loaded.
    const stale = /This limit changed\. Reopen it before saving\./;
    await budgets.setMonthlyLimit('2026-05', 1000, null, 'lock.db');
    assert.equal(await budgets.getMonthlyLimit('2026-05', 'lock.db'), 1000, 'A new limit saves when none existed (expected null)');
    await budgets.setMonthlyLimit('2026-05', 2000, 1000, 'lock.db');
    assert.equal(await budgets.getMonthlyLimit('2026-05', 'lock.db'), 2000, 'An unchanged limit saves the new value');
    await budgets.setMonthlyLimit('2026-05', 2000, 2000, 'lock.db');
    assert.equal(await budgets.getMonthlyLimit('2026-05', 'lock.db'), 2000, 'Saving the same value is allowed');
    await budgets.setMonthlyLimit('2026-05', 3000, 2000, 'lock.db'); // another screen saves while a form opened at 2000 is still open
    await assert.rejects(budgets.setMonthlyLimit('2026-05', 4000, 2000, 'lock.db'), stale, 'A stale form cannot overwrite a limit that changed after it opened');
    assert.equal(await budgets.getMonthlyLimit('2026-05', 'lock.db'), 3000, 'The newer limit survives the rejected save');
    await assert.rejects(budgets.setMonthlyLimit('2026-05', 4000, null, 'lock.db'), stale, 'A form that saw no limit cannot overwrite an existing one');
    await budgets.setMonthlyLimit('2026-06', 500, null, 'lock.db'); // another screen creates a limit while a form opened with none
    await assert.rejects(budgets.setMonthlyLimit('2026-06', 700, null, 'lock.db'), stale, 'A form opened with no limit fails when another limit was created meanwhile');
    assert.equal(await budgets.getMonthlyLimit('2026-06', 'lock.db'), 500, 'The limit created meanwhile is kept');
    await budgets.deleteMonthlyLimit('2026-06', 500, 'lock.db');
    await assert.rejects(budgets.setMonthlyLimit('2026-06', 700, 500, 'lock.db'), stale, 'A form opened before a delete cannot recreate the deleted limit');
    assert.equal(await budgets.ensureMonthlyLimit('2026-06', 'lock.db'), null, 'A rejected save keeps the deletion marker, so the previous month is not copied in');
    await budgets.setMonthlyLimit('2026-06', 700, null, 'lock.db');
    assert.equal(await budgets.getMonthlyLimit('2026-06', 'lock.db'), 700, 'A reopened form (expected null) can set the limit again');
    await assert.rejects(budgets.setMonthlyLimit('2026-06', 800, undefined, 'lock.db'), stale, 'A missing expected value fails closed');
    assert.equal(await budgets.getMonthlyLimit('2026-06', 'lock.db'), 700);
    console.log('Monthly limit save lock checks passed: unchanged save, changed-after-open rejection, save from no limit, limit created or deleted meanwhile.');
  } finally {
    for (const db of connections) db.close();
    await new Promise(resolve => setTimeout(resolve, 100));
    try { fs.rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); }
    catch { console.warn(`Test database cleanup deferred: ${folder}`); }
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
