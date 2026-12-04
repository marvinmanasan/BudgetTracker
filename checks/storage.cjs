const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs");
const path = require("node:path");
const { createLoader } = require("./load-typescript.cjs");

async function main() {
  fs.mkdirSync(".expo", { recursive: true });
  const folder = fs.mkdtempSync(path.resolve(".expo", "bulsa-storage-check-"));
  const filename = path.join(folder, "check.db");
  let native;
  let openCalls = 0;
  let failOpen = true;
  let failSetup = false;
  let failRead = false;
  const adapter = () => {
    const connection = native;
    return ({
    execAsync: async (sql) => {
      connection.exec(sql);
      if (failSetup && sql.includes("CREATE TABLE")) throw new Error("setup interrupted");
    },
    getFirstAsync: async (sql, ...params) => connection.prepare(sql).get(...params) ?? null,
    getAllAsync: async (sql, ...params) => {
      if (failRead) throw new Error("read failed");
      return connection.prepare(sql).all(...params);
    },
    runAsync: async (sql, ...params) => connection.prepare(sql).run(...params),
    closeAsync: async () => { connection.close(); if (native === connection) native = undefined; },
    withTransactionAsync: async (callback) => {
      connection.exec("BEGIN");
      try { await callback(); connection.exec("COMMIT"); }
      catch (error) { connection.exec("ROLLBACK"); throw error; }
    },
  });
  };
  const fresh = () => createLoader({ "expo-sqlite": {
    openDatabaseAsync: async (name) => {
      if (name !== "bulsa-choices.db") openCalls++;
      if (failOpen) throw new Error("open failed");
      if (name === "bulsa-choices.db") {
        const legacy = new DatabaseSync(path.join(folder, "test-legacy-choices.db"));
        return { getFirstAsync: async (sql, ...params) => legacy.prepare(sql).get(...params) ?? null, closeAsync: async () => legacy.close() };
      }
      native = new DatabaseSync(name === "bulsa.db" ? filename : path.join(folder, name));
      return adapter();
    },
  }});
  try {
    let load = fresh();
    let database = load("src/storage/database.ts");
    await assert.rejects(database.openDatabase(), /open failed/);
    failOpen = false;
    const [db, same] = await Promise.all([database.openDatabase(), database.openDatabase()]);
    assert.equal(db, same);
    assert.equal(openCalls, 2, "concurrent callers share retry initialization");
    const store = load("src/storage/transactions.ts");
    assert.equal(typeof store.saveTransaction, "function");
    await load('src/storage/wallets.ts').setOpening('wallet-cash',100000);
    const record = { id: "check-1", type: "expense", amountCentavos: 18050,
      category: "Food", date: "2026-11-03", paymentMethod: "Cash", note: "O'Brien'); DROP TABLE transactions; --", walletId: 'wallet-cash' };
    await store.saveTransaction(record);
    const firstSaved = (await store.getTransactions())[0];
    const { createdAt: firstSavedAt, ...firstSavedFields } = firstSaved;
    assert.deepEqual(firstSavedFields, record);
    assert(Number.isFinite(Date.parse(firstSaved.createdAt)), 'New entries receive a valid saved-time timestamp');
    await assert.rejects(store.saveTransaction(record), /UNIQUE/);
    for (const fields of [
      { amountCentavos: 0 }, { amountCentavos: 1.5 }, { amountCentavos: Infinity },
      { amountCentavos: -1 }, { amountCentavos: Number.MAX_SAFE_INTEGER + 1 },
      { type: "savings" }, { date: "2026-02-30" }, { date: "2026-13-01" },
      { category: " " }, { paymentMethod: "" }, { id: "" },
    ]) await assert.rejects(store.saveTransaction({ ...record, ...fields }));
    failRead = true;
    await assert.rejects(store.getTransactions(), /read failed/);
    failRead = false;
    assert.equal((await store.getTransactions()).length, 1);
    await db.closeAsync();
    load = fresh();
    database = load("src/storage/database.ts");
    const reopened = await database.openDatabase();
    const reopenedRecord = (await load("src/storage/transactions.ts").getTransactions())[0];
    const { createdAt: reopenedTime, ...reopenedFields } = reopenedRecord;
    assert.deepEqual(reopenedFields, record);
    assert.equal(reopenedTime, firstSavedAt, 'Saved time persists when the database is reopened');
    const income = { ...record, id: "income-check", type: "income", date: "2024-02-29", note: undefined };
    await load("src/storage/transactions.ts").saveTransaction(income);
    const rows = await load("src/storage/transactions.ts").getTransactions();
    assert.equal(rows.length, 2);
    assert.equal(rows[1].id, "income-check");
    assert.equal(rows[1].note, undefined);
    const storeAgain = load("src/storage/transactions.ts");
    assert.equal((await storeAgain.getTransactions("isolated.db")).length, 0);
    await load('src/storage/wallets.ts').setOpening('wallet-cash',100000,"isolated.db");
    await storeAgain.saveTransaction({ ...record, amountCentavos: 123 }, "isolated.db");
    assert.equal((await storeAgain.getTransactions())[0].amountCentavos, 18050);
    assert.equal((await storeAgain.getTransactions("isolated.db"))[0].amountCentavos, 123);
    await (await database.openDatabase("isolated.db")).closeAsync();
    const draft = { ...record, id: "snapshot-check", amountCentavos: 2500 };
    const saving = storeAgain.saveTransaction(draft);
    draft.amountCentavos = -1;
    draft.note = "changed while saving";
    await saving;
    const storedDraft = (await storeAgain.getTransactions()).find((row) => row.id === "snapshot-check");
    assert.equal(storedDraft.amountCentavos, 2500);
    assert.equal(storedDraft.note, record.note);
    await reopened.execAsync("PRAGMA user_version = 8");
    await reopened.closeAsync();
    load = fresh();
    database = load("src/storage/database.ts");
    let recovered = await database.openDatabase();
    assert.equal((await recovered.getFirstAsync("PRAGMA user_version")).user_version, 11,
      "schema 8 database with a pre-existing createdAt column upgrades safely");
    await recovered.closeAsync();
    native = new DatabaseSync(filename);
    native.exec("PRAGMA foreign_keys = OFF; BEGIN; ALTER TABLE transactions RENAME TO transactions_previous; CREATE TABLE transactions(id TEXT PRIMARY KEY NOT NULL,type TEXT NOT NULL,amountCentavos INTEGER NOT NULL,category TEXT NOT NULL,date TEXT NOT NULL,paymentMethod TEXT NOT NULL,note TEXT,walletId TEXT,createdAt TEXT); INSERT INTO transactions SELECT id,type,amountCentavos,category,date,paymentMethod,note,CASE WHEN id='income-check' THEN NULL ELSE walletId END,CASE WHEN id='income-check' THEN '2026-11-03 01:02:03' ELSE createdAt END FROM transactions_previous; DROP TABLE transactions_previous; CREATE INDEX transaction_wallet ON transactions(walletId); COMMIT; PRAGMA user_version = 9");
    native.close(); native = undefined;
    load = fresh();
    database = load("src/storage/database.ts");
    recovered = await database.openDatabase();
    const migratedLedger = await load("src/storage/wallets.ts").getLedger();
    assert.equal(migratedLedger.transactions.find(row => row.id === 'income-check').walletId, 'wallet-cash',
      "legacy transactions without a wallet are assigned to Cash without dropping records");
    assert.equal(migratedLedger.transactions.find(row => row.id === 'income-check').createdAt, '2026-11-03T01:02:03.000Z',
      "legacy SQLite saved-time text is normalized to the current ISO format");
    assert.equal((await recovered.getFirstAsync("PRAGMA user_version")).user_version, 11,
      "schema 9 database advances after repairing legacy wallet links");
    await recovered.closeAsync();
    native = new DatabaseSync(filename);
    native.prepare("UPDATE transactions SET createdAt=? WHERE id=?").run('2026-11-03 01:02:03', 'income-check');
    native.exec('PRAGMA user_version = 10');
    native.close(); native = undefined;
    load = fresh();
    database = load("src/storage/database.ts");
    const timestampRecovered = await database.openDatabase();
    const timestampLedger = await load("src/storage/wallets.ts").getLedger();
    assert.equal(timestampLedger.transactions.find(row => row.id === 'income-check').createdAt, '2026-11-03T01:02:03.000Z',
      "schema 10 databases rerun timestamp repair in a new migration");
    assert.equal((await timestampRecovered.getFirstAsync("PRAGMA user_version")).user_version, 11);
    await timestampRecovered.closeAsync();
    load = fresh();
    database = load("src/storage/database.ts");
    const current = await database.openDatabase();
    await current.execAsync("PRAGMA user_version = 12");
    await current.closeAsync();
    await assert.rejects(fresh()("src/storage/database.ts").openDatabase(), /newer|version/i);
    if (native) { native.close(); native = undefined; }
    native = new DatabaseSync(filename);
    assert.equal(native.prepare("PRAGMA user_version").get().user_version, 12);
    native.exec("PRAGMA user_version = 0; DROP TABLE budget_periods; DROP TABLE savings_contributions; DROP TABLE savings_goals; DROP TABLE category_allocations; DROP TABLE monthly_limits; DROP TABLE custom_choices; DROP TABLE transfers; DROP TABLE balance_changes; DROP TABLE transactions; DROP TABLE wallets; DROP TABLE activity_order;");
    native.close(); native = undefined;
    failSetup = true;
    load = fresh(); database = load("src/storage/database.ts");
    await assert.rejects(database.openDatabase(), /setup interrupted/);
    if (native) { native.close(); native = undefined; }
    native = new DatabaseSync(filename);
    assert.equal(native.prepare("PRAGMA user_version").get().user_version, 0);
    assert.equal(native.prepare("SELECT name FROM sqlite_master WHERE name='transactions'").get(), undefined);
    native.close(); native = undefined;
    failSetup = false;
    const retried = await database.openDatabase();
    assert.equal((await retried.getFirstAsync("PRAGMA user_version")).user_version, 11);
    console.log("Storage checks passed: real SQLite persistence, parameter binding, validation, duplicate protection, read failure, initialization retry, concurrency, schema rollback/newer-version protection.");
  } finally {
    if (native) native.close();
    try { fs.rmSync(folder, { recursive: true, force: true }); }
    catch { console.warn(`Test database cleanup deferred: ${folder}`); }
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
