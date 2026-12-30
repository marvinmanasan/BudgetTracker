import * as SQLite from "expo-sqlite";
import { legacyActivityOrder } from '../lib/activity';
import { choiceKey } from '../lib/choices';
import { STARTER_QUICK_ADDS } from '../lib/daily-records';
import { bumpDataVersion } from './data-version';

const activityOrderTriggers = `
          CREATE TRIGGER IF NOT EXISTS activity_transactions_added AFTER INSERT ON transactions BEGIN
            INSERT INTO activity_order(recordType,recordId) SELECT 'transaction',NEW.id WHERE NOT EXISTS(SELECT 1 FROM activity_order WHERE recordType='transaction' AND recordId=NEW.id);
          END;
          CREATE TRIGGER IF NOT EXISTS activity_transfers_added AFTER INSERT ON transfers BEGIN
            INSERT INTO activity_order(recordType,recordId) SELECT 'transfer',NEW.id WHERE NOT EXISTS(SELECT 1 FROM activity_order WHERE recordType='transfer' AND recordId=NEW.id);
          END;
          CREATE TRIGGER IF NOT EXISTS activity_changes_added AFTER INSERT ON balance_changes BEGIN
            INSERT INTO activity_order(recordType,recordId) SELECT 'change',NEW.id WHERE NOT EXISTS(SELECT 1 FROM activity_order WHERE recordType='change' AND recordId=NEW.id);
          END;
          CREATE TRIGGER IF NOT EXISTS activity_transfers_removed AFTER DELETE ON transfers BEGIN
            DELETE FROM activity_order WHERE recordType='transfer' AND recordId=OLD.id;
          END;
          CREATE TRIGGER IF NOT EXISTS activity_changes_removed AFTER DELETE ON balance_changes BEGIN
            DELETE FROM activity_order WHERE recordType='change' AND recordId=OLD.id;
          END;
`;

const databasePromises = new Map<string, Promise<SQLite.SQLiteDatabase>>();

// Share initialization across simultaneous callers. A failed open can be retried.
export function openDatabase(
  name = "bulsa.db",
  legacyChoicesName = name === "bulsa.db" ? "bulsa-choices.db" : undefined,
): Promise<SQLite.SQLiteDatabase> {
  let promise = databasePromises.get(name);
  if (!promise) {
    promise = initializeDatabase(name, legacyChoicesName).catch((error) => {
      databasePromises.delete(name);
      throw error;
    });
    databasePromises.set(name, promise);
  }
  return promise;
}

type LegacyChoice = { id: string; kind: string; name: string; nameKey: string };

async function readLegacyChoices(name: string): Promise<LegacyChoice[]> {
  const legacy = await SQLite.openDatabaseAsync(name);
  try {
    const table = await legacy.getFirstAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type='table' AND name='custom_choices'");
    return table ? await legacy.getAllAsync<LegacyChoice>('SELECT id,kind,name,nameKey FROM custom_choices ORDER BY rowid') : [];
  } finally { await legacy.closeAsync(); }
}

async function initializeDatabase(name: string, legacyChoicesName?: string) {
  const db = await SQLite.openDatabaseAsync(name);
  try {
    const versionRow = await db.getFirstAsync<{ user_version: number }>(
      "PRAGMA user_version",
    );
    const version = versionRow?.user_version ?? 0;
    if (version > 19) {
      throw new Error(
        "This database uses a newer version. Update Bulsa before opening it.",
      );
    }
    await db.execAsync('PRAGMA foreign_keys = ON');
    // A save then waits for the phone's storage once and not several times. It is still written
    // completely before it counts as saved (synchronous stays FULL).
    await db.execAsync('PRAGMA journal_mode = WAL');
    if (version < 6) {
      // Read the old independent file without changing or deleting it. Only the
      // main database is written, so table/copy/version changes commit together.
      const choices = version < 5 && legacyChoicesName ? await readLegacyChoices(legacyChoicesName) : [];
      await db.withTransactionAsync(async () => {
        if (version < 5) {
        if (version < 4) {
          if (version < 2) {
            if (version === 0) {
              await db.execAsync(`
      CREATE TABLE IF NOT EXISTS transactions(
      id TEXT PRIMARY KEY NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('expense', 'income')),
      amountCentavos INTEGER NOT NULL CHECK (amountCentavos > 0),
      category TEXT NOT NULL,
      date TEXT NOT NULL,
      paymentMethod TEXT NOT NULL,
      note TEXT);
      `);
            }
            await db.execAsync(`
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
          `);
            for (const [id, name] of [['gcash','GCash'],['gotyme','GoTyme'],['maribank','MariBank'],['maya','Maya'],['cash','Cash']]) {
              await db.runAsync('INSERT INTO wallets(id,name,nameKey,included,hidden) VALUES(?,?,?,1,0)', 'wallet-' + id, name, name.toLowerCase());
            }
          }
          await db.execAsync(`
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
          `);
        }
        await db.execAsync(`CREATE TABLE IF NOT EXISTS custom_choices (
          id TEXT PRIMARY KEY NOT NULL,
          kind TEXT NOT NULL CHECK(kind IN ('expense','income')),
          name TEXT NOT NULL,
          nameKey TEXT NOT NULL,
          UNIQUE(kind,nameKey)
        );`);
        for (const choice of choices) {
          await db.runAsync('INSERT INTO custom_choices(id,kind,name,nameKey) VALUES(?,?,?,?)', choice.id, choice.kind, choice.name, choice.nameKey);
        }
        // Schema version is the one-time migration marker. Restoring an empty
        // list later cannot accidentally import the retained legacy file again.
        await db.execAsync('PRAGMA user_version = 5');
        }
        await db.execAsync(`CREATE TABLE activity_order (
          sequence INTEGER PRIMARY KEY AUTOINCREMENT CHECK(sequence > 0 AND sequence <= 9007199254740991),
          recordType TEXT NOT NULL CHECK(recordType IN ('transaction','transfer','change')),
          recordId TEXT NOT NULL,
          UNIQUE(recordType,recordId)
        );`);
        const historical = legacyActivityOrder({
          transactions: await db.getAllAsync<{ id: string }>('SELECT id FROM transactions ORDER BY rowid'),
          transfers: await db.getAllAsync<{ id: string; createdAt: string }>('SELECT id,createdAt FROM transfers ORDER BY rowid'),
          changes: await db.getAllAsync<{ id: string; createdAt: string }>('SELECT id,createdAt FROM balance_changes ORDER BY rowid'),
        });
        for (const row of historical) await db.runAsync('INSERT INTO activity_order(sequence,recordType,recordId) VALUES(?,?,?)', row.sequence, row.recordType, row.recordId);
        // Transaction identities keep a deleted record's position for Undo.
        // Non-Undo types drop identities when removed, so a fresh starting
        // balance after reset gets a new position. Edits and clocks do not move rows.
        await db.execAsync(activityOrderTriggers);
        await db.execAsync('PRAGMA user_version = 6');
      });
    }
    // Some local unreleased schema6 builds predate the non-Undo delete triggers.
    // Idempotent trigger installation repairs that draft without rewriting rows.
    if (version === 6) await db.withTransactionAsync(() => db.execAsync(activityOrderTriggers));
    if (version < 7) await db.withTransactionAsync(async () => {
      await db.execAsync(`
        CREATE TABLE budget_periods (
          id TEXT PRIMARY KEY NOT NULL,
          title TEXT NOT NULL CHECK(length(trim(title)) > 0),
          startDate TEXT NOT NULL,
          endDate TEXT NOT NULL CHECK(endDate >= startDate),
          limitCentavos INTEGER NOT NULL CHECK(typeof(limitCentavos)='integer' AND limitCentavos >= 0 AND limitCentavos <= 9007199254740991)
        );
        ALTER TABLE savings_goals ADD COLUMN deadline TEXT;
        PRAGMA user_version = 7;
      `);
    });
    if (version < 8) await db.withTransactionAsync(async () => {
      let cash = await db.getFirstAsync<{ id: string }>("SELECT id FROM wallets WHERE nameKey='cash'");
      if (!cash) {
        let id = 'wallet-cash', suffix = 1;
        while (await db.getFirstAsync('SELECT id FROM wallets WHERE id=?', id)) id = `wallet-cash-${suffix++}`;
        await db.runAsync('INSERT INTO wallets(id,name,nameKey,included,hidden) VALUES(?,?,?,?,?)', id, 'Cash', 'cash', 1, 0);
        cash = { id };
      }
      await db.runAsync('UPDATE transactions SET walletId=? WHERE walletId IS NULL', cash.id);
      await db.execAsync(`
        CREATE TABLE transactions_cash_migration(
          id TEXT PRIMARY KEY NOT NULL,
          type TEXT NOT NULL CHECK (type IN ('expense', 'income')),
          amountCentavos INTEGER NOT NULL CHECK (amountCentavos > 0),
          category TEXT NOT NULL,
          date TEXT NOT NULL,
          paymentMethod TEXT NOT NULL,
          note TEXT,
          walletId TEXT NOT NULL REFERENCES wallets(id) ON DELETE RESTRICT
        );
        INSERT INTO transactions_cash_migration(id,type,amountCentavos,category,date,paymentMethod,note,walletId)
          SELECT id,type,amountCentavos,category,date,paymentMethod,note,walletId FROM transactions;
        DROP TABLE transactions;
        ALTER TABLE transactions_cash_migration RENAME TO transactions;
        CREATE INDEX transaction_wallet ON transactions(walletId);
      `);
      await db.execAsync(activityOrderTriggers);
      await db.execAsync('PRAGMA user_version = 8');
    });
    if (version < 9) await db.withTransactionAsync(async () => {
      const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(transactions)');
      if (!columns.some(column => column.name === 'createdAt')) {
        await db.execAsync('ALTER TABLE transactions ADD COLUMN createdAt TEXT');
      }
      await db.execAsync('PRAGMA user_version = 9');
    });
    if (version < 10) await db.withTransactionAsync(async () => {
      let cash = await db.getFirstAsync<{ id: string }>("SELECT id FROM wallets WHERE nameKey='cash'");
      if (!cash) {
        let id = 'wallet-cash', suffix = 1;
        while (await db.getFirstAsync('SELECT id FROM wallets WHERE id=?', id)) id = `wallet-cash-${suffix++}`;
        await db.runAsync('INSERT INTO wallets(id,name,nameKey,included,hidden) VALUES(?,?,?,?,?)', id, 'Cash', 'cash', 1, 0);
        cash = { id };
      }
      await db.runAsync('UPDATE transactions SET walletId=? WHERE walletId IS NULL', cash.id);
      await db.execAsync('PRAGMA user_version = 10');
    });
    if (version < 11) await db.withTransactionAsync(async () => {
      await db.execAsync(`UPDATE transactions
        SET createdAt=strftime('%Y-%m-%dT%H:%M:%fZ',createdAt)
        WHERE length(createdAt)=19 AND substr(createdAt,11,1)=' ' AND datetime(createdAt) IS NOT NULL`);
      await db.execAsync('PRAGMA user_version = 11');
    });
    if (version < 12) await db.withTransactionAsync(() => db.execAsync(`
      CREATE TABLE IF NOT EXISTS removed_monthly_limits (month TEXT PRIMARY KEY NOT NULL);
      PRAGMA user_version = 12;
    `));
    if (version < 13) await db.withTransactionAsync(() => db.execAsync(`
      CREATE TABLE IF NOT EXISTS spending_limits (
        id TEXT PRIMARY KEY NOT NULL, cadence TEXT NOT NULL, startDate TEXT NOT NULL, endDate TEXT,
        limitCentavos INTEGER NOT NULL CHECK (limitCentavos >= 0), allocations TEXT NOT NULL
      );
      PRAGMA user_version = 13;
    `));
    // v14: optional icon per custom category (NULL = tag icon). Additive; old rows keep working.
    if (version < 14) await db.withTransactionAsync(async () => {
      const table = await db.getFirstAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type='table' AND name='custom_choices'");
      const columns = table ? await db.getAllAsync<{ name: string }>('PRAGMA table_info(custom_choices)') : [];
      if (table && !columns.some(column => column.name === 'icon')) await db.execAsync('ALTER TABLE custom_choices ADD COLUMN icon TEXT');
      await db.execAsync('PRAGMA user_version = 14');
    });
    // v15: earlier names of a renamed category, so its spending still counts toward its limit.
    // Also repair recurring limits that overlapped after the phone's date moved back: the older
    // one ends the day before the next starts, which is how the app already showed them.
    if (version < 15) await db.withTransactionAsync(async () => {
      const table = await db.getFirstAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type='table' AND name='custom_choices'");
      const columns = table ? await db.getAllAsync<{ name: string }>('PRAGMA table_info(custom_choices)') : [];
      if (table && !columns.some(column => column.name === 'previousNames')) await db.execAsync('ALTER TABLE custom_choices ADD COLUMN previousNames TEXT');
      await db.execAsync(`UPDATE spending_limits SET endDate=(
          SELECT date(MIN(later.startDate),'-1 day') FROM spending_limits later
          WHERE later.cadence<>'Custom' AND later.startDate>spending_limits.startDate)
        WHERE cadence<>'Custom' AND EXISTS(
          SELECT 1 FROM spending_limits later WHERE later.cadence<>'Custom' AND later.startDate>spending_limits.startDate
          AND (spending_limits.endDate IS NULL OR later.startDate<=spending_limits.endDate));
        PRAGMA user_version = 15;`);
    });
    // v16: the daily records (quick add chips, no-spend days, patches, payday), the 52-week ipon and
    // broken alkansya. Only new tables and columns: no saved row is rewritten.
    if (version < 16) await db.withTransactionAsync(async () => {
      const chips = await db.getFirstAsync("SELECT name FROM sqlite_master WHERE type='table' AND name='quick_adds'");
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS quick_adds (
          id TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL CHECK(length(trim(name)) > 0),
          nameKey TEXT NOT NULL UNIQUE,
          category TEXT NOT NULL CHECK(length(trim(category)) > 0),
          amountCentavos INTEGER NOT NULL CHECK(typeof(amountCentavos)='integer' AND amountCentavos > 0 AND amountCentavos <= 9007199254740991),
          position INTEGER NOT NULL CHECK(typeof(position)='integer' AND position BETWEEN 0 AND 5),
          confirmed INTEGER NOT NULL CHECK(confirmed IN (0,1))
        );
        CREATE TABLE IF NOT EXISTS no_spend_days (date TEXT PRIMARY KEY NOT NULL, createdAt TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS earned_patches (
          patchId TEXT PRIMARY KEY NOT NULL CHECK(patchId IN ('streak-7','saved-10000','no-spend-3','alkansya-full','under-limit','parol','saranggola','tag-ulan')),
          earnedOn TEXT NOT NULL,
          sewnOn TEXT
        );
        CREATE TABLE IF NOT EXISTS payday (
          id INTEGER PRIMARY KEY CHECK(id = 1),
          cadence TEXT NOT NULL CHECK(cadence IN ('weekly','biweekly','semimonthly','monthly','once')),
          anchorDate TEXT NOT NULL,
          lowPerDayCentavos INTEGER NOT NULL CHECK(typeof(lowPerDayCentavos)='integer' AND lowPerDayCentavos >= 0 AND lowPerDayCentavos <= 9007199254740991),
          showLowFirst INTEGER NOT NULL CHECK(showLowFirst IN (0,1))
        );
      `);
      for (const [table, column, definition] of [
        ['savings_goals', 'kind', "TEXT NOT NULL DEFAULT 'goal' CHECK(kind IN ('goal','ipon'))"],
        ['savings_goals', 'brokenOn', 'TEXT'],
        ['savings_contributions', 'week', "INTEGER CHECK(week IS NULL OR (typeof(week)='integer' AND week BETWEEN 1 AND 52))"],
      ]) {
        const columns = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
        if (!columns.some(item => item.name === column)) await db.execAsync(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
      }
      // One ipon runs at a time, and each of its weeks is paid once.
      await db.execAsync(`
        CREATE UNIQUE INDEX IF NOT EXISTS one_running_ipon ON savings_goals(kind) WHERE kind='ipon' AND brokenOn IS NULL;
        CREATE UNIQUE INDEX IF NOT EXISTS one_payment_per_week ON savings_contributions(goalId,week) WHERE week IS NOT NULL;
      `);
      // The starter categories are ready-made ones, which cannot be renamed or removed.
      if (!chips) for (const chip of STARTER_QUICK_ADDS) {
        await db.runAsync('INSERT INTO quick_adds(id,name,nameKey,category,amountCentavos,position,confirmed) VALUES(?,?,?,?,?,?,0)', chip.id, chip.name, choiceKey(chip.name), chip.category, chip.amountCentavos, chip.position);
      }
      await db.execAsync('PRAGMA user_version = 16');
    });
    // v17: bills, low wallet amounts, and a ninth patch. The patches move to a table that allows its id; nothing else is rewritten.
    if (version < 17) await db.withTransactionAsync(async () => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS bills (
          id TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL CHECK(length(trim(name)) > 0),
          amountCentavos INTEGER NOT NULL CHECK(typeof(amountCentavos)='integer' AND amountCentavos > 0 AND amountCentavos <= 9007199254740991),
          category TEXT NOT NULL CHECK(length(trim(category)) > 0),
          walletId TEXT,
          dueDay INTEGER NOT NULL CHECK(typeof(dueDay)='integer' AND dueDay BETWEEN 1 AND 31),
          remind INTEGER NOT NULL CHECK(remind IN (0,1)),
          startMonth TEXT NOT NULL,
          createdOn TEXT NOT NULL,
          endedOn TEXT
        );
        CREATE TABLE IF NOT EXISTS bill_months (
          billId TEXT NOT NULL,
          month TEXT NOT NULL,
          movedTo TEXT,
          status TEXT CHECK(status IS NULL OR status IN ('paid','linked','skipped')),
          transactionId TEXT CHECK((transactionId IS NOT NULL) = (status IS NOT NULL AND status <> 'skipped')),
          PRIMARY KEY(billId, month)
        );
        CREATE UNIQUE INDEX IF NOT EXISTS one_bill_per_expense ON bill_months(transactionId) WHERE transactionId IS NOT NULL;
        CREATE TABLE IF NOT EXISTS low_amounts (
          walletId TEXT PRIMARY KEY NOT NULL,
          amountCentavos INTEGER NOT NULL CHECK(typeof(amountCentavos)='integer' AND amountCentavos >= 0 AND amountCentavos <= 9007199254740991),
          warn INTEGER NOT NULL CHECK(warn IN (0,1))
        );
        DROP TABLE IF EXISTS earned_patches_v17;
        CREATE TABLE earned_patches_v17 (
          patchId TEXT PRIMARY KEY NOT NULL CHECK(patchId IN ('streak-7','saved-10000','no-spend-3','alkansya-full','under-limit','parol','saranggola','tag-ulan','within-budget-7')),
          earnedOn TEXT NOT NULL,
          sewnOn TEXT
        );
        INSERT INTO earned_patches_v17(patchId,earnedOn,sewnOn) SELECT patchId,earnedOn,sewnOn FROM earned_patches ORDER BY rowid;
        DROP TABLE earned_patches;
        ALTER TABLE earned_patches_v17 RENAME TO earned_patches;
        PRAGMA user_version = 17;
      `);
    });
    if (version < 18) await db.withTransactionAsync(async () => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS day_amounts (
          date TEXT PRIMARY KEY NOT NULL,
          amountCentavos INTEGER NOT NULL CHECK(typeof(amountCentavos)='integer' AND amountCentavos >= 0 AND amountCentavos <= 9007199254740991)
        );
        PRAGMA user_version = 18;
      `);
    });
    // v19: the ways to save the 52-week ipon. One that was started before keeps growing by ₱50.
    if (version < 19) await db.withTransactionAsync(async () => {
      const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(savings_goals)');
      for (const [column, definition] of [['plan', "TEXT CHECK(plan IS NULL OR plan IN ('any','same','grows'))"], ['startedOn', 'TEXT']]) {
        if (!columns.some(item => item.name === column)) await db.execAsync(`ALTER TABLE savings_goals ADD COLUMN ${column} ${definition}`);
      }
      await db.execAsync(`
        UPDATE savings_goals SET plan='grows' WHERE kind='ipon' AND plan IS NULL;
        PRAGMA user_version = 19;
      `);
    });
    return db;
  } catch (error) {
    await db.closeAsync().catch(() => {});
    throw error;
  }
}

async function changedRows(db: SQLite.SQLiteDatabase) {
  try { return (await db.getFirstAsync<{ n: number }>('SELECT total_changes() AS n'))?.n ?? -1; } catch { return -1; }
}

// Every storage operation uses this queue. No unrelated query can enter a write transaction.
const operations = new Map<string, Promise<unknown>>();
export function withDatabase<T>(name: string, work: (db: SQLite.SQLiteDatabase) => Promise<T>, write = false): Promise<T> {
  const previous = operations.get(name) ?? Promise.resolve();
  const next = previous.catch(() => {}).then(async () => {
    const db = await openDatabase(name);
    if (!write) return work(db);
    // Shared screen data re-reads only after real changes: compare SQLite's count of changed
    // rows before and after. A no-op write (INSERT OR IGNORE that inserts nothing) changes nothing.
    const before = await changedRows(db);
    try {
      let result!: T;
      await db.withTransactionAsync(async () => { result = await work(db); });
      return result;
    } finally {
      if (await changedRows(db) !== before) bumpDataVersion();
    }
  });
  operations.set(name, next);
  void next.finally(() => { if (operations.get(name) === next) operations.delete(name); }).catch(() => {});
  return next;
}
