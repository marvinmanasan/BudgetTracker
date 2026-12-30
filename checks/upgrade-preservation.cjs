const assert = require('node:assert/strict');
const withoutNewIcon=rows=>rows.map(row=>{const {icon,previousNames,...rest}=row;if((icon??previousNames??null)!==null)throw new Error("Migrated custom choice must have no icon or earlier names");return rest;});
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createLoader } = require('./load-typescript.cjs');

// Frozen v1.0.0 schema from src/storage/database.ts at commit 8a5c300.
// Keep this independent of current migrations. No Git installation/history is
// needed to run the check, and no database outside this test folder may open.
const V1_SCHEMA = `PRAGMA foreign_keys=ON;

    CREATE TABLE IF NOT EXISTS transactions(
    id TEXT PRIMARY KEY NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('expense', 'income')),
    amountCentavos INTEGER NOT NULL CHECK (amountCentavos > 0),
    category TEXT NOT NULL,
    date TEXT NOT NULL,
    paymentMethod TEXT NOT NULL,
    note TEXT);
    

          CREATE TABLE IF NOT EXISTS wallets (
            id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL,
            nameKey TEXT NOT NULL UNIQUE,
            included INTEGER NOT NULL CHECK(included IN (0,1)),
            hidden INTEGER NOT NULL CHECK(hidden IN (0,1)),
            createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
          ALTER TABLE transactions ADD COLUMN walletId TEXT REFERENCES wallets(id) ON DELETE RESTRICT;
          CREATE TABLE IF NOT EXISTS balance_changes (
            id TEXT PRIMARY KEY NOT NULL, walletId TEXT NOT NULL REFERENCES wallets(id) ON DELETE RESTRICT,
            kind TEXT NOT NULL CHECK(kind IN ('opening','adjustment')),
            deltaCentavos INTEGER NOT NULL, date TEXT NOT NULL,
            reason TEXT NOT NULL, targetCentavos INTEGER,
            createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
          CREATE UNIQUE INDEX IF NOT EXISTS one_opening_per_wallet ON balance_changes(walletId) WHERE kind='opening';
          CREATE TABLE IF NOT EXISTS transfers (
            id TEXT PRIMARY KEY NOT NULL,
            fromWalletId TEXT NOT NULL REFERENCES wallets(id) ON DELETE RESTRICT,
            toWalletId TEXT NOT NULL REFERENCES wallets(id) ON DELETE RESTRICT,
            amountCentavos INTEGER NOT NULL CHECK(amountCentavos > 0),
            date TEXT NOT NULL, note TEXT NOT NULL,
            createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CHECK(fromWalletId <> toWalletId)
          );
          CREATE INDEX IF NOT EXISTS transaction_wallet ON transactions(walletId);
          CREATE INDEX IF NOT EXISTS balance_wallet ON balance_changes(walletId);
          CREATE INDEX IF NOT EXISTS transfer_source ON transfers(fromWalletId);
          CREATE INDEX IF NOT EXISTS transfer_destination ON transfers(toWalletId);
        

          CREATE TABLE IF NOT EXISTS monthly_limits (
            month TEXT PRIMARY KEY NOT NULL,
            limitCentavos INTEGER NOT NULL CHECK (
              typeof(limitCentavos) = 'integer' AND
              limitCentavos >= 0 AND limitCentavos <= 9007199254740991
            )
          );
          CREATE TABLE IF NOT EXISTS category_allocations (
            month TEXT NOT NULL REFERENCES monthly_limits(month) ON DELETE RESTRICT,
            category TEXT NOT NULL CHECK(length(trim(category)) > 0),
            limitCentavos INTEGER NOT NULL CHECK(typeof(limitCentavos) = 'integer' AND limitCentavos >= 0 AND limitCentavos <= 9007199254740991),
            PRIMARY KEY(month, category)
          );
          CREATE TABLE IF NOT EXISTS savings_goals (
            id TEXT PRIMARY KEY NOT NULL,
            title TEXT NOT NULL CHECK(length(trim(title)) > 0),
            targetCentavos INTEGER NOT NULL CHECK(typeof(targetCentavos) = 'integer' AND targetCentavos > 0 AND targetCentavos <= 9007199254740991)
          );
          CREATE TABLE IF NOT EXISTS savings_contributions (
            id TEXT PRIMARY KEY NOT NULL,
            goalId TEXT NOT NULL REFERENCES savings_goals(id) ON DELETE RESTRICT,
            amountCentavos INTEGER NOT NULL CHECK(typeof(amountCentavos) = 'integer' AND amountCentavos > 0 AND amountCentavos <= 9007199254740991),
            date TEXT NOT NULL,
            note TEXT NOT NULL
          );
          CREATE INDEX IF NOT EXISTS savings_goal_history ON savings_contributions(goalId,date);
          PRAGMA user_version = 4;
        `;

const financialTables = ['wallets', 'transactions', 'balance_changes', 'transfers', 'monthly_limits', 'category_allocations', 'savings_goals', 'savings_contributions'];
const stamp = '2026-11-12 08:09:10';
const mainName = 'test-upgrade-financial.db';
const legacyName = 'test-upgrade-choices.db';
const settingsName = 'test-upgrade-settings.db';
const jsonRows = rows => rows.map(row => ({ ...row }));
function snapshot(db, tables = financialTables) {
  return Object.fromEntries(tables.map(table => [table, jsonRows(db.prepare(`SELECT rowid AS originalRowid,* FROM ${table} ORDER BY rowid`).all())]));
}
function ledgerFromRows(tables) {
  return {
    wallets: tables.wallets.map(row => ({ id: row.id, name: row.name, included: row.included === 1, hidden: row.hidden === 1 })),
    transactions: tables.transactions.map(({ originalRowid, ...row }) => ({ ...row, note: row.note ?? undefined, walletId: row.walletId ?? undefined })),
    changes: tables.balance_changes.map(({ originalRowid, createdAt, ...row }) => row),
    transfers: tables.transfers.map(({ originalRowid, createdAt, ...row }) => row),
  };
}
function seedVersionOne(folder) {
  const db = new DatabaseSync(path.join(folder, mainName));
  db.exec(V1_SCHEMA);
  assert.equal(db.prepare('PRAGMA user_version').get().user_version, 4);
  const insertWallet = db.prepare('INSERT INTO wallets(id,name,nameKey,included,hidden,createdAt,updatedAt) VALUES(?,?,?,?,?,?,?)');
  for (const [id, name, included, hidden] of [
    ['wallet-gcash', 'GCash', 1, 0], ['wallet-cash', 'Cash', 1, 1],
    ['wallet-maya', 'Maya', 0, 1], ['wallet-gotyme', 'GoTyme', 1, 0],
    ['wallet-maribank', 'MariBank', 1, 0], ['household', 'Sari-Sari 🧺', 1, 1],
  ]) insertWallet.run(id, name, name.toLowerCase(), included, hidden, stamp, stamp);
  const change = db.prepare('INSERT INTO balance_changes(id,walletId,kind,deltaCentavos,date,reason,targetCentavos,createdAt) VALUES(?,?,?,?,?,?,?,?)');
  for (const [id, amount] of [['wallet-gcash', 100000], ['wallet-cash', 0], ['wallet-maya', 200000], ['wallet-gotyme', -5000], ['household', 12345]]) {
    change.run('opening-' + id, id, 'opening', amount, '2026-11-01', 'Starting balance', null, stamp);
  }
  change.run('old-adjustment', 'wallet-gcash', 'adjustment', -2500, '2026-11-13', "Counted on 11-13-2026: ₱900.00\nDo not change this reason.", 90000, stamp);
  const transaction = db.prepare('INSERT INTO transactions(id,type,amountCentavos,category,date,paymentMethod,note,walletId) VALUES(?,?,?,?,?,?,?,?)');
  const rows = [
    ['old-expense-gcash', 'expense', 12500, 'Food', '2026-11-12', 'GCash', "Lola's lunch 🧺\n11-12-2026 · keep 100%", 'wallet-gcash'],
    ['old-income-gcash', 'income', 20000, 'Weekend  Pay', '2026-11-10', 'Bank deposit', null, 'wallet-gcash'],
    ['old-zero-cash', 'expense', 15000, 'Tricycle Fare (Old)', '2026-11-11', 'Cash', '', 'wallet-cash'],
    ['old-excluded-maya', 'expense', 10000, 'Groceries', '2026-11-11', 'Maya', 'Hidden and excluded still count in spending', 'wallet-maya'],
    ['old-custom-wallet', 'expense', 2345, 'Lutong Bahay', '2026-11-09', 'Cash', 'Centavos stay exact: 23.45', 'household'],
    ['old-general-expense', 'expense', 4567, 'Everything Else', '2026-11-08', 'Not specified', 'Historical reserved label stays', null],
    ['old-general-income', 'income', 1234, 'Allowance (Old)', '2026-11-07', 'Not specified', '11-07-2026', null],
    ['old-october-expense', 'expense', 2500, 'Obsolete Category', '2026-10-31', 'Cash', '10-31-2026', null],
  ];
  for (const row of rows) transaction.run(...row);
  const transfer = db.prepare('INSERT INTO transfers(id,fromWalletId,toWalletId,amountCentavos,date,note,createdAt) VALUES(?,?,?,?,?,?,?)');
  transfer.run('old-included-transfer', 'wallet-gcash', 'wallet-cash', 15000, '2026-11-11', '11-11-2026 · no income or expense', stamp);
  transfer.run('old-cross-inclusion-transfer', 'wallet-maya', 'household', 5000, '2026-11-09', 'From excluded wallet to hidden included wallet', stamp);
  for (const row of [['2026-10', 0], ['2026-11', 100000], ['2026-12', 56789]]) db.prepare('INSERT INTO monthly_limits VALUES(?,?)').run(...row);
  for (const row of [['2026-10', 'Obsolete Category', 0], ['2026-11', 'Food', 40000], ['2026-11', 'Tricycle Fare (Old)', 10000]]) db.prepare('INSERT INTO category_allocations VALUES(?,?,?)').run(...row);
  for (const row of [['main', 'School Fund 🧺', 100000], ['older-goal', 'Old Goal', 50000]]) db.prepare('INSERT INTO savings_goals VALUES(?,?,?)').run(...row);
  for (const row of [
    ['old-saving-november', 'main', 12345, '2026-11-12', '11-12-2026 · first envelope'],
    ['old-saving-october', 'main', 1000, '2026-10-31', "Lola's spare coins"],
    ['old-saving-other-goal', 'older-goal', 777, '2026-11-01', 'Older contribution must remain'],
  ]) db.prepare('INSERT INTO savings_contributions VALUES(?,?,?,?,?)').run(...row);
  const before = snapshot(db);
  const beforeSchema = jsonRows(db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY name").all());
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  assert.equal(db.prepare("SELECT count(*) AS count FROM sqlite_master WHERE name IN ('custom_choices','activity_order')").get().count, 0, 'Fixture must be original v1 schema4, not downgraded current schema');
  db.close();

  const legacy = new DatabaseSync(path.join(folder, legacyName));
  legacy.exec(`CREATE TABLE custom_choices(id TEXT PRIMARY KEY NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('expense','income')),name TEXT NOT NULL,nameKey TEXT NOT NULL,UNIQUE(kind,nameKey))`);
  const choices = [
    ['legacy-reserved', 'expense', ' Everything Else ', 'everything else'],
    ['legacy-food', 'expense', 'Lutong Bahay', 'lutong bahay'],
    ['legacy-income', 'income', '  Weekend  Pay  ', 'weekend  pay'],
    ['legacy-unicode', 'income', 'Padala 🧺', 'padala 🧺'],
  ];
  for (const row of choices) legacy.prepare('INSERT INTO custom_choices VALUES(?,?,?,?)').run(...row);
  const beforeChoices = jsonRows(legacy.prepare('SELECT * FROM custom_choices ORDER BY rowid').all());
  legacy.close();

  const settings = new DatabaseSync(path.join(folder, settingsName));
  settings.exec('CREATE TABLE preferences(id INTEGER PRIMARY KEY CHECK(id=1),value TEXT NOT NULL); PRAGMA user_version=1;');
  const preferenceValue = '{ "displayName": "Sample Household", "appearance": "dark", "onboardingComplete": true }';
  settings.prepare('INSERT INTO preferences(id,value) VALUES(1,?)').run(preferenceValue);
  const beforeSettings = snapshot(settings, ['preferences']);
  settings.close();
  return { before, beforeSchema, beforeChoices, beforeSettings, preferences: JSON.parse(preferenceValue) };
}

async function main() {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'bulsa-v1-upgrade-'));
  const connections = new Set();
  const opened = [];
  const allowed = new Set([mainName, legacyName, settingsName]);
  const bridge = { openDatabaseAsync: async name => {
    assert(allowed.has(name), `Never open a user's database: ${name}`);
    opened.push(name);
    const db = new DatabaseSync(path.join(folder, name)); connections.add(db);
    return {
      execAsync: async sql => db.exec(sql),
      getFirstAsync: async (sql, ...args) => db.prepare(sql).get(...args) ?? null,
      getAllAsync: async (sql, ...args) => db.prepare(sql).all(...args),
      runAsync: async (sql, ...args) => db.prepare(sql).run(...args),
      withTransactionAsync: async work => { db.exec('BEGIN'); try { await work(); db.exec('COMMIT'); } catch (error) { db.exec('ROLLBACK'); throw error; } },
      closeAsync: async () => { if (connections.delete(db)) db.close(); },
    };
  } };
  const fresh = () => createLoader({ 'expo-sqlite': bridge });
  try {
    const fixture = seedVersionOne(folder);
    const legacyBytes = fs.readFileSync(path.join(folder, legacyName));
    const settingsBytes = fs.readFileSync(path.join(folder, settingsName));
    let load = fresh();
    const { deriveBalances, monthlyTotals } = load('src/lib/ledger.ts');
    const { savingsSummary } = load('src/lib/savings-summary.ts');
    const baseline = ledgerFromRows(fixture.before);
    const oldBalances = deriveBalances(baseline);
    assert.deepEqual(Object.fromEntries(oldBalances.wallets.map(w => [w.id, w.balanceCentavos])), {
      'wallet-gcash': 90000, 'wallet-cash': 0, 'wallet-maya': 185000,
      'wallet-gotyme': -5000, 'wallet-maribank': 0, household: 15000,
    });
    assert.equal(oldBalances.generalCentavos, -5833);
    assert.equal(oldBalances.totalCentavos, 94167);
    const expectedMigratedBalances = structuredClone(oldBalances);
    expectedMigratedBalances.wallets.find(wallet => wallet.id === 'wallet-cash').balanceCentavos += oldBalances.generalCentavos;
    expectedMigratedBalances.generalCentavos = 0;
    const expectedMigratedRows = structuredClone(fixture.before);
    for (const row of expectedMigratedRows.transactions) {
      if (row.walletId == null) row.walletId = 'wallet-cash';
      row.createdAt = null;
    }
    const months = ['2026-10', '2026-11', '2026-12'];
    const oldMonthly = months.map(month => [month, monthlyTotals(baseline, month)]);
    assert.deepEqual(oldMonthly, [
      ['2026-10', { incomeCentavos: 0, expenseCentavos: 2500 }],
      ['2026-11', { incomeCentavos: 21234, expenseCentavos: 44412 }],
      ['2026-12', { incomeCentavos: 0, expenseCentavos: 0 }],
    ]);
    const oldGoals = fixture.before.savings_goals.map(({ originalRowid, ...goal }) => goal);
    const oldContributions = fixture.before.savings_contributions.map(({ originalRowid, ...record }) => record);
    const oldSavings = oldGoals.map(goal => savingsSummary(goal, oldContributions));
    assert.equal(oldSavings[0].savedCentavos, 13345);
    assert.equal(oldSavings[1].savedCentavos, 777);

    if (process.argv.includes('--keep-fixture')) {
      const workspace = path.resolve(__dirname, '..');
      const destination = path.resolve(workspace, '.expo', 'upgrade-validation', 'fixture');
      assert(destination.startsWith(path.join(workspace, '.expo') + path.sep), 'Keep fixture artifacts inside the ignored workspace folder');
      fs.mkdirSync(destination, { recursive: true });
      for (const [source, target] of [[mainName, 'bulsa.db'], [legacyName, 'bulsa-choices.db'], [settingsName, 'bulsa-settings.db']]) {
        fs.copyFileSync(path.join(folder, source), path.join(destination, target));
      }
      const manifest = {
        sourceVersion: '1.0.0', sourceCommit: '8a5c300', financialSchemaVersion: 4,
        note: 'Fictional sample data only. These three SQLite files were copied after seed connections closed and before any latest-source migration.',
        financialRows: fixture.before, originalSchema: fixture.beforeSchema,
        customChoices: fixture.beforeChoices, preferencesRows: fixture.beforeSettings,
        preferences: fixture.preferences,
        expected: {
          balances: oldBalances,
          monthlyTotals: Object.fromEntries(oldMonthly),
          savings: Object.fromEntries(oldGoals.map((goal, index) => [goal.id, oldSavings[index]])),
        },
      };
      fs.writeFileSync(path.join(destination, 'v1-fixture.json'), JSON.stringify(manifest, null, 2) + '\n');
      console.log(`Kept original schema4 fixture in ${destination}`);
    }
    let db = await load('src/storage/database.ts').openDatabase(mainName, legacyName);
    const raw = () => Object.fromEntries(financialTables.map(table => [table, jsonRows(dbForInspect().prepare(`SELECT rowid AS originalRowid,* FROM ${table} ORDER BY rowid`).all()).map(row => { if (table === 'savings_goals') { assert.equal(row.deadline, null); assert.equal(row.kind, 'goal'); assert.equal(row.brokenOn, null); assert.equal(row.plan, null); assert.equal(row.startedOn, null); const {deadline, kind, brokenOn, plan, startedOn, ...legacy} = row; return legacy; } if (table === 'savings_contributions') { assert.equal(row.week, null); const {week, ...legacy} = row; return legacy; } return row; })]));
    // Inspection uses a separate read connection, never the user's app database.
    let inspect;
    function dbForInspect() { if (!inspect) { inspect = new DatabaseSync(path.join(folder, mainName)); connections.add(inspect); } return inspect; }
    assert.equal((await db.getFirstAsync('PRAGMA user_version')).user_version, 19);
    const originalSchemaStillPresent = () => {
      const current = new Map(jsonRows(dbForInspect().prepare("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'").all()).map(row => [row.name, row]));
      for (const original of fixture.beforeSchema) {
        const entry = current.get(original.name);
        if (original.name === 'transactions') {
          const walletColumn = dbForInspect().prepare('PRAGMA table_info(transactions)').all().find(column => column.name === 'walletId');
          assert.equal(walletColumn.notnull, 1, 'Migrated transactions require a wallet');
          const timeColumn = dbForInspect().prepare('PRAGMA table_info(transactions)').all().find(column => column.name === 'createdAt');
          assert.equal(timeColumn.notnull, 0, 'Historical transactions remain honestly time-unknown');
          continue;
        }
        if (original.name === 'savings_goals') entry.sql = entry.sql.replace(", deadline TEXT, kind TEXT NOT NULL DEFAULT 'goal' CHECK(kind IN ('goal','ipon')), brokenOn TEXT, plan TEXT CHECK(plan IS NULL OR plan IN ('any','same','grows')), startedOn TEXT)", ')');
        if (original.name === 'savings_contributions') entry.sql = entry.sql.replace(", week INTEGER CHECK(week IS NULL OR (typeof(week)='integer' AND week BETWEEN 1 AND 52)))", ')');
        assert.deepEqual(entry, original, `Original table/index must remain unchanged except the added savings columns: ${original.name}`);
      }
    };
    originalSchemaStillPresent();
    assert.deepEqual(raw(), expectedMigratedRows, 'Every pre-existing row keeps its ID, date, label, amount, note, flag, timestamp and rowid while old unassigned entries move to Cash');
    assert.deepEqual(withoutNewIcon(jsonRows(await db.getAllAsync('SELECT * FROM custom_choices ORDER BY rowid'))), fixture.beforeChoices, 'Legacy choice identities, spacing, keys and reserved names migrate exactly');
    assert.deepEqual(fs.readFileSync(path.join(folder, legacyName)), legacyBytes, 'Legacy choices file remains byte-identical');
    assert.deepEqual(fs.readFileSync(path.join(folder, settingsName)), settingsBytes, 'Financial migration never writes the settings file');
    assert(!opened.includes(settingsName), 'Financial migration must not open preferences');
    assert.equal((await db.getAllAsync('PRAGMA foreign_key_check')).length, 0);
    const compareDerived = async () => {
      const ledger = await load('src/storage/wallets.ts').getLedger(mainName);
      const { activityOrder } = ledger;
      assert.deepEqual(deriveBalances(ledger), expectedMigratedBalances, 'Cash receives the old General balance while the combined Total Budget stays equal');
      assert.deepEqual(months.map(month => [month, monthlyTotals(ledger, month)]), oldMonthly, 'Each month retains identical income and spending');
      const saved = await load('src/storage/savings.ts').getSavings(mainName);
      assert.deepEqual(saved.goals.map(goal => savingsSummary(goal, jsonRows(saved.contributions))), oldSavings, 'All goals, progress, remaining money and contribution history stay equal');
      assert.equal(activityOrder.length, baseline.transactions.length + baseline.changes.length + baseline.transfers.length, 'New order metadata covers every old Activity record once');
      return activityOrder;
    };
    const order = await compareDerived();
    const preferenceStore = load('src/storage/preferences.ts');
    assert.deepEqual(await preferenceStore.getPreferences(settingsName), {...fixture.preferences,themeStyle:'stitched',showMonthlyLimitOnExpense:false,sounds:true,haptics:true,soundProfile:'immersive',soundStyle:'refined',appLock:false}, 'Old preference JSON acquires the new defaults (limit display off, sound and vibration on) without changing its stored fields');
    const inspectSettings = new DatabaseSync(path.join(folder, settingsName)); connections.add(inspectSettings);
    assert.deepEqual(snapshot(inspectSettings, ['preferences']), fixture.beforeSettings, 'Display preferences preserve the exact stored JSON, not only parsed values');
    assert.equal(inspectSettings.prepare('PRAGMA user_version').get().user_version, 1); inspectSettings.close(); connections.delete(inspectSettings);
    const legacyOpens = opened.filter(name => name === legacyName).length;
    inspect.close(); connections.delete(inspect); inspect = undefined;
    for (const connection of [...connections]) { connection.close(); connections.delete(connection); }
    load = fresh();
    db = await load('src/storage/database.ts').openDatabase(mainName, legacyName);
    assert.equal(opened.filter(name => name === legacyName).length, legacyOpens, 'Reopening schema6 must not import the legacy file again');
    assert.deepEqual(raw(), expectedMigratedRows, 'Reopen is idempotent for every migrated original row');
    originalSchemaStillPresent();
    assert.deepEqual(await compareDerived(), order, 'Reopen preserves assigned Activity order');
    assert.deepEqual(withoutNewIcon(jsonRows(await db.getAllAsync('SELECT * FROM custom_choices ORDER BY rowid'))), fixture.beforeChoices);
    assert.deepEqual(fs.readFileSync(path.join(folder, legacyName)), legacyBytes);
    inspect.close(); connections.delete(inspect); inspect = undefined;
    const count = Object.values(fixture.before).reduce((sum, rows) => sum + rows.length, 0);
    console.log(`V1 upgrade preservation passed: schema4→16, ${count} preserved financial rows across8 tables,4 exact legacy choices, unchanged settings, Cash migration, nullable legacy Activity times, balances/months/savings and idempotent reopen. SQLite verification only, not APK upgrade acceptance.`);
  } finally {
    for (const db of connections) db.close();
    fs.rmSync(folder, { recursive: true, force: true });
  }
}
// Frozen version 15 schema (Bulsa 2.1.5 and 2.2.0), written by the code at commit 4ec7772.
const V15_SCHEMA = `
  CREATE TABLE wallets ( id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, nameKey TEXT NOT NULL UNIQUE, included INTEGER NOT NULL CHECK(included IN (0,1)), hidden INTEGER NOT NULL CHECK(hidden IN (0,1)), createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP );
  CREATE TABLE balance_changes ( id TEXT PRIMARY KEY NOT NULL, walletId TEXT NOT NULL REFERENCES wallets(id) ON DELETE RESTRICT, kind TEXT NOT NULL CHECK(kind IN ('opening','adjustment')), deltaCentavos INTEGER NOT NULL, date TEXT NOT NULL, reason TEXT NOT NULL, targetCentavos INTEGER, createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP );
  CREATE UNIQUE INDEX one_opening_per_wallet ON balance_changes(walletId) WHERE kind='opening';
  CREATE TABLE transfers ( id TEXT PRIMARY KEY NOT NULL, fromWalletId TEXT NOT NULL REFERENCES wallets(id) ON DELETE RESTRICT, toWalletId TEXT NOT NULL REFERENCES wallets(id) ON DELETE RESTRICT, amountCentavos INTEGER NOT NULL CHECK(amountCentavos > 0), date TEXT NOT NULL, note TEXT NOT NULL, createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, CHECK(fromWalletId <> toWalletId) );
  CREATE INDEX balance_wallet ON balance_changes(walletId);
  CREATE INDEX transfer_source ON transfers(fromWalletId);
  CREATE INDEX transfer_destination ON transfers(toWalletId);
  CREATE TABLE monthly_limits ( month TEXT PRIMARY KEY NOT NULL, limitCentavos INTEGER NOT NULL CHECK ( typeof(limitCentavos) = 'integer' AND limitCentavos >= 0 AND limitCentavos <= 9007199254740991 ) );
  CREATE TABLE category_allocations ( month TEXT NOT NULL REFERENCES monthly_limits(month) ON DELETE RESTRICT, category TEXT NOT NULL CHECK(length(trim(category)) > 0), limitCentavos INTEGER NOT NULL CHECK(typeof(limitCentavos) = 'integer' AND limitCentavos >= 0 AND limitCentavos <= 9007199254740991), PRIMARY KEY(month, category) );
  CREATE TABLE savings_goals ( id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL CHECK(length(trim(title)) > 0), targetCentavos INTEGER NOT NULL CHECK(typeof(targetCentavos) = 'integer' AND targetCentavos > 0 AND targetCentavos <= 9007199254740991) , deadline TEXT);
  CREATE TABLE savings_contributions ( id TEXT PRIMARY KEY NOT NULL, goalId TEXT NOT NULL REFERENCES savings_goals(id) ON DELETE RESTRICT, amountCentavos INTEGER NOT NULL CHECK(typeof(amountCentavos) = 'integer' AND amountCentavos > 0 AND amountCentavos <= 9007199254740991), date TEXT NOT NULL, note TEXT NOT NULL );
  CREATE INDEX savings_goal_history ON savings_contributions(goalId,date);
  CREATE TABLE custom_choices ( id TEXT PRIMARY KEY NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('expense','income')), name TEXT NOT NULL, nameKey TEXT NOT NULL, icon TEXT, previousNames TEXT, UNIQUE(kind,nameKey) );
  CREATE TABLE activity_order ( sequence INTEGER PRIMARY KEY AUTOINCREMENT CHECK(sequence > 0 AND sequence <= 9007199254740991), recordType TEXT NOT NULL CHECK(recordType IN ('transaction','transfer','change')), recordId TEXT NOT NULL, UNIQUE(recordType,recordId) );
  CREATE TRIGGER activity_transfers_added AFTER INSERT ON transfers BEGIN INSERT INTO activity_order(recordType,recordId) SELECT 'transfer',NEW.id WHERE NOT EXISTS(SELECT 1 FROM activity_order WHERE recordType='transfer' AND recordId=NEW.id); END;
  CREATE TRIGGER activity_changes_added AFTER INSERT ON balance_changes BEGIN INSERT INTO activity_order(recordType,recordId) SELECT 'change',NEW.id WHERE NOT EXISTS(SELECT 1 FROM activity_order WHERE recordType='change' AND recordId=NEW.id); END;
  CREATE TRIGGER activity_transfers_removed AFTER DELETE ON transfers BEGIN DELETE FROM activity_order WHERE recordType='transfer' AND recordId=OLD.id; END;
  CREATE TRIGGER activity_changes_removed AFTER DELETE ON balance_changes BEGIN DELETE FROM activity_order WHERE recordType='change' AND recordId=OLD.id; END;
  CREATE TABLE budget_periods ( id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL CHECK(length(trim(title)) > 0), startDate TEXT NOT NULL, endDate TEXT NOT NULL CHECK(endDate >= startDate), limitCentavos INTEGER NOT NULL CHECK(typeof(limitCentavos)='integer' AND limitCentavos >= 0 AND limitCentavos <= 9007199254740991) );
  CREATE TABLE "transactions"( id TEXT PRIMARY KEY NOT NULL, type TEXT NOT NULL CHECK (type IN ('expense', 'income')), amountCentavos INTEGER NOT NULL CHECK (amountCentavos > 0), category TEXT NOT NULL, date TEXT NOT NULL, paymentMethod TEXT NOT NULL, note TEXT, walletId TEXT NOT NULL REFERENCES wallets(id) ON DELETE RESTRICT , createdAt TEXT);
  CREATE INDEX transaction_wallet ON transactions(walletId);
  CREATE TRIGGER activity_transactions_added AFTER INSERT ON transactions BEGIN INSERT INTO activity_order(recordType,recordId) SELECT 'transaction',NEW.id WHERE NOT EXISTS(SELECT 1 FROM activity_order WHERE recordType='transaction' AND recordId=NEW.id); END;
  CREATE TABLE removed_monthly_limits (month TEXT PRIMARY KEY NOT NULL);
  CREATE TABLE spending_limits ( id TEXT PRIMARY KEY NOT NULL, cadence TEXT NOT NULL, startDate TEXT NOT NULL, endDate TEXT, limitCentavos INTEGER NOT NULL CHECK (limitCentavos >= 0), allocations TEXT NOT NULL );
  PRAGMA user_version=15;
`;

// A copy of a version 15 database opens as version 16 with every record equal.
async function fromVersion15() {
  const connections = [], sql = [];
  let failOn = null;
  const open = db => createLoader({ 'expo-sqlite': { openDatabaseAsync: async () => {
    const run = text => { sql.push(text); if (failOn?.test(text)) throw new Error('upgrade interrupted'); };
    return {
      execAsync: async text => { run(text); db.exec(text); }, getFirstAsync: async (text, ...args) => { run(text); return db.prepare(text).get(...args) ?? null; },
      getAllAsync: async (text, ...args) => { run(text); return db.prepare(text).all(...args); }, runAsync: async (text, ...args) => { run(text); return db.prepare(text).run(...args); },
      withTransactionAsync: async work => { db.exec('BEGIN'); try { await work(); db.exec('COMMIT'); } catch (error) { db.exec('ROLLBACK'); throw error; } },
      closeAsync: async () => {},
    };
  } } });
  try {
    const db = new DatabaseSync(':memory:'); connections.push(db);
    db.exec(V15_SCHEMA);
    db.exec(`
      INSERT INTO wallets(id,name,nameKey,included,hidden,createdAt,updatedAt) VALUES('wallet-cash','Cash','cash',1,0,'${stamp}','${stamp}'),('bank','Bangko 🏦','bangko 🏦',0,1,'${stamp}','${stamp}');
      INSERT INTO balance_changes VALUES('o1','wallet-cash','opening',500000,'2026-11-01','Starting balance',NULL,'${stamp}'),('o2','bank','opening',0,'2026-11-01','Starting balance',NULL,'${stamp}');
      INSERT INTO transactions VALUES('t1','expense',1300,'Transport','2026-11-02','Cash','Jeep','wallet-cash','2026-11-02T01:02:03.004Z'),('t2','income',99,'Pay','2026-11-02','Cash',NULL,'wallet-cash',NULL),('t3','expense',5,'Dating Kape','2026-11-03','Cash','','wallet-cash','2026-11-03T01:02:03.004Z');
      INSERT INTO transfers VALUES('x1','wallet-cash','bank',2500,'2026-11-04','','${stamp}');
      DELETE FROM transactions WHERE id='t2';
      INSERT INTO monthly_limits VALUES('2026-11',100000);
      INSERT INTO category_allocations VALUES('2026-11','Kape',4000);
      INSERT INTO removed_monthly_limits VALUES('2026-10');
      INSERT INTO spending_limits VALUES('s1','Weekly','2026-11-02',NULL,50000,'[{"category":"Kape","limitCentavos":100}]');
      INSERT INTO budget_periods VALUES('p1','Bakasyon','2026-12-20','2026-12-31',70000);
      INSERT INTO savings_goals VALUES('g1','Motor 🛵',6890000,'2027-01-31'),('g2','Loose',1,NULL);
      INSERT INTO savings_contributions VALUES('c1','g1',5000,'2026-11-05','Week 1'),('c2','g1',5000,'2026-11-05',''),('c3','g2',9,'2026-11-05','');
      INSERT INTO custom_choices VALUES('k1','expense','Kape','kape','☕','["Dating Kape"]'),('k2','income','Jeep','jeep',NULL,NULL);
    `);
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map(row => row.name);
    const columns = Object.fromEntries(tables.map(table => [table, db.prepare(`PRAGMA table_info(${table})`).all().map(row => row.name)]));
    const read = () => Object.fromEntries(tables.map(table => [table, jsonRows(db.prepare(`SELECT rowid AS originalRowid,${columns[table].join(',')} FROM ${table} ORDER BY rowid`).all())]));
    const schemaOf = () => JSON.stringify(db.prepare('SELECT type,name,sql FROM sqlite_master ORDER BY name').all());
    const before = read(), beforeSchema = schemaOf();

    // A failure at any step leaves the version 15 file exactly as it was.
    for (const step of [/CREATE TABLE IF NOT EXISTS quick_adds/, /ADD COLUMN brokenOn/, /ADD COLUMN week/, /one_running_ipon/, /INSERT INTO quick_adds/, /user_version = 16/]) {
      failOn = step;
      await assert.rejects(open(db)('src/storage/database.ts').openDatabase('v15.db'), /upgrade interrupted/);
      assert.equal(db.prepare('PRAGMA user_version').get().user_version, 15);
      assert.equal(schemaOf(), beforeSchema);
    }
    failOn = null; sql.length = 0;
    let load = open(db);
    await load('src/storage/database.ts').openDatabase('v15.db');
    assert.equal(db.prepare('PRAGMA user_version').get().user_version, 19);
    assert.deepEqual(read(), before, 'Every version 15 record is equal after the upgrade');
    assert(!sql.some(text => /\btransactions\b|\btransfers\b|\bbalance_changes\b|\bactivity_order\b/.test(text)), 'The upgrade never reads the long tables, so its time does not grow with them');
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
    const chips = () => jsonRows(db.prepare('SELECT * FROM quick_adds ORDER BY position').all());
    assert.deepEqual(chips(), [
      { id: 'quick-jeep', name: 'Jeep', nameKey: 'jeep', category: 'Transport', amountCentavos: 1300, position: 0, confirmed: 0 },
      { id: 'quick-kape', name: 'Kape', nameKey: 'kape', category: 'Food', amountCentavos: 4500, position: 1, confirmed: 0 },
      { id: 'quick-lunch', name: 'Lunch', nameKey: 'lunch', category: 'Food', amountCentavos: 12000, position: 2, confirmed: 0 },
    ]);
    for (const table of ['no_spend_days', 'earned_patches', 'payday']) assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n, 0);
    const saved = await load('src/storage/savings.ts').getSavings('v15.db');
    assert.deepEqual(saved.goals.map(goal => ({ ...goal })), [{ id: 'g1', title: 'Motor 🛵', targetCentavos: 6890000, deadline: '2027-01-31' }, { id: 'g2', title: 'Loose', targetCentavos: 1 }], 'An old goal is an ordinary, unbroken goal');
    await load('src/storage/backup.ts').createFinancialBackup('v15.db');

    // From version 17 (3.1.0 before the kept amounts) only the empty table is added, and a failure keeps the old file.
    db.exec("DROP TABLE day_amounts; INSERT INTO bills VALUES('net','Internet',155000,'Bills',NULL,28,1,'2026-12','2026-12-01',NULL); INSERT INTO bill_months VALUES('net','2026-12',NULL,'skipped',NULL); PRAGMA user_version = 17;");
    const seventeen = schemaOf(), saved17 = () => jsonRows([...db.prepare('SELECT * FROM bills').all(), ...db.prepare('SELECT * FROM bill_months').all()]), bills17 = saved17();
    failOn = /CREATE TABLE IF NOT EXISTS day_amounts/;
    await assert.rejects(open(db)('src/storage/database.ts').openDatabase('v15.db'), /upgrade interrupted/);
    assert.equal(schemaOf(), seventeen); assert.equal(db.prepare('PRAGMA user_version').get().user_version, 17);
    failOn = null; load = open(db);
    await load('src/storage/database.ts').openDatabase('v15.db');
    assert.equal(db.prepare('PRAGMA user_version').get().user_version, 19);
    assert.deepEqual(read(), before); assert.deepEqual(saved17(), bills17);
    assert.deepEqual(db.prepare('SELECT * FROM day_amounts').all(), [], 'No past amount is made up');

    // Opening it again does no work, and removed starter chips stay removed.
    db.exec('DELETE FROM quick_adds'); sql.length = 0;
    load = open(db);
    await load('src/storage/database.ts').openDatabase('v15.db');
    assert.deepEqual(sql, ['PRAGMA user_version', 'PRAGMA foreign_keys = ON', 'PRAGMA journal_mode = WAL'], 'An upgraded database opens without any upgrade work');
    assert.deepEqual(chips(), []);
    console.log('Version 15 upgrade passed: every record equal, rollback at each step, starter chips once, no read of the long tables.');
  } finally { for (const db of connections) db.close(); }
}
main().then(fromVersion15).catch(error => { console.error(error); process.exitCode = 1; });
