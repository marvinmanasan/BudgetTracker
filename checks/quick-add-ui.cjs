// Quick add on the screen, over a real database: one tap is one expense, Undo while it lasts, the
// price question, a passed limit, deleted wallets and categories, and hidden money.
const assert = require('node:assert/strict'), { DatabaseSync } = require('node:sqlite');
const { createLoader } = require('./load-typescript.cjs');

let db, failOn = null, statements = [];
const plain = row => row ? { ...row } : null;
const expo = { openDatabaseAsync: async () => { db ??= new DatabaseSync(':memory:'); return {
  closeAsync: async () => {}, execAsync: async sql => db.exec(sql),
  runAsync: async (sql, ...args) => { if (failOn?.test(sql)) throw new Error('Disk is full.'); statements.push(sql); return db.prepare(sql).run(...args); },
  getAllAsync: async (sql, ...args) => db.prepare(sql).all(...args).map(plain), getFirstAsync: async (sql, ...args) => plain(db.prepare(sql).get(...args)),
  withTransactionAsync: async work => { db.exec('BEGIN'); try { await work(); db.exec('COMMIT'); } catch (error) { db.exec('ROLLBACK'); throw error; } },
}; } };

// Timers of the Undo run on a clock of our own; saving runs on the real one.
let now = 0, timers = [], undoAsked = 5000;
const realTimeout = setTimeout, realClear = clearTimeout;
global.setTimeout = (work, ms = 0, ...rest) => ms < 1000 ? realTimeout(work, ms, ...rest) : (timers.push({ at: now + ms, work }), timers.at(-1));
global.clearTimeout = timer => { if (timers.includes(timer)) timers = timers.filter(other => other !== timer); else realClear(timer); };
const pass = ms => { now += ms; const due = timers.filter(timer => timer.at <= now); timers = timers.filter(timer => timer.at > now); due.forEach(timer => timer.work()); };
const realNow = Date.now;
Date.now = () => realNow() + now;
global.requestIdleCallback = work => { setImmediate(work); return 0; };
const settle = () => new Promise(resolve => realTimeout(resolve, 25));

// One mounted useQuickAdd().
let slots = [], cursor = 0, routes = [], preferences = {}, sounds = [];
const react = { useState(first) { const at = cursor++; if (!(at in slots)) slots[at] = first; return [slots[at], next => { slots[at] = next; }]; }, useCallback: work => work, useMemo: work => work(), useEffect() {}, useRef: current => ({ current }), useSyncExternalStore: (_, read) => read() };
const load = createLoader({
  'expo-sqlite': expo, react, 'react-native': { AccessibilityInfo: { getRecommendedTimeoutMillis: async () => undoAsked }, AppState: { addEventListener: () => ({ remove() {} }) } },
  'expo-router': { useFocusEffect() {} }, './use-bulsa-theme': { useBulsaTheme: () => ({ preferences }) ,useBulsaLook:() => ({ preferences }) }, '../services/feedback': { feedback: kind => sounds.push(kind) },
  './use-safe-router': { useSafeRouter: () => ({ push: route => routes.push(route), navigate: route => routes.push(route) }) },
});
const quick = load('src/hooks/use-quick-add.ts'), { ledgerResource } = load('src/hooks/ledger-store.ts'), { quickAddsResource } = load('src/hooks/daily-store.ts');
const { choicesResource } = load('src/hooks/use-choices.ts'), { spendingLimitsResource } = load('src/hooks/use-spending-limits.ts');
const { setOpening } = load('src/storage/wallets.ts'), { quickAddMessage } = load('src/lib/quick-adds.ts'), { sharedBalances } = load('src/lib/ledger.ts');
const { startMoneyPrivacy, toggleMoneyHidden, amountText, HIDDEN_AMOUNT } = load('src/hooks/money-privacy.ts');

const hook = () => { cursor = 0; return quick.useQuickAdd(); };
const chip = name => quickAddsResource.get().data.find(item => item.name === name);
const count = () => db.prepare('SELECT COUNT(*) n FROM transactions').get().n;
const total = () => sharedBalances(ledgerResource.get().data).totalCentavos;
const news = () => quick.useQuickAddNews();
const say = hidden => { const { saved } = news(); return quickAddMessage({ record: saved.record, name: saved.record.note, walletName: saved.walletName, hidden, passed: saved.passed }); };
const refresh = () => Promise.all([ledgerResource, quickAddsResource, choicesResource('expense'), spendingLimitsResource].map(resource => resource.refresh()));

(async () => {
  await quickAddsResource.refresh();
  await setOpening('wallet-cash', 100000);
  await refresh();

  // The first tap asks for the price and saves nothing. The answer is kept, and that expense saved.
  hook().tap(chip('Jeep')); await settle();
  assert.equal(count(), 0, 'Nothing is saved before the price is known');
  assert.deepEqual([hook().question.kind, hook().question.walletName], ['price', 'Cash']);
  await hook().setPrice(chip('Jeep'), 1500); await settle();
  assert.equal(hook().question, null); assert.equal(chip('Jeep').confirmed, true);
  assert.deepEqual([count(), total(), say(false)], [1, 98500, 'Jeep ₱15 saved to Cash.']);

  // Undo within the time: the record is gone and the total is back. A second Undo does nothing.
  pass(4999); assert(quick.quickAddUndoWaiting(), 'Undo is there until the fifth second ends');
  await Promise.all([quick.undoQuickAdd(), quick.undoQuickAdd()]); await settle();
  assert.deepEqual([count(), total(), news()], [0, 100000, null]);

  // One tap is one expense, also when it is a double tap.
  hook().tap(chip('Jeep')); hook().tap(chip('Jeep')); await settle();
  assert.deepEqual([count(), total()], [1, 98500], 'A second tap while saving is ignored');
  hook().tap(chip('Jeep')); await settle();
  assert.equal(count(), 1, 'So is the second half of a double tap, after a fast save');
  // After the time there is nothing to undo any more.
  pass(5000); assert.equal(news(), null);
  await quick.undoQuickAdd(); await settle();
  assert.deepEqual([count(), total()], [1, 98500], 'The expense stays');
  undoAsked = 20000; hook().tap(chip('Jeep')); await settle();
  pass(5000); assert(quick.quickAddUndoWaiting(), 'The phone asked for more time'); pass(15000); assert.equal(news(), null); undoAsked = 5000;

  // A failed save says so, keeps nothing, and the next tap works.
  failOn = /INSERT INTO transactions/i; hook().tap(chip('Jeep')); await settle(); failOn = null;
  assert.deepEqual([count(), news().saved, sounds.at(-1)], [2, null, 'error']); assert.match(news().error, /Jeep was not saved/);

  // A limit: the message says that it is passed, and hidden money shows no digit.
  db.prepare("INSERT INTO spending_limits(id,cadence,startDate,endDate,limitCentavos,allocations) VALUES('d','Daily','2020-01-01',NULL,4000,'[]')").run(); await refresh();
  hook().tap(chip('Jeep')); await settle();
  assert.match(say(false), /₱15 saved to Cash\. ₱5 over your daily limit\./); assert.doesNotMatch(say(true), /\d/);
  await quick.undoQuickAdd(); await settle();

  // A deleted category asks for a new one; the answer is kept and used.
  db.prepare("UPDATE quick_adds SET category='Gone' WHERE id='quick-jeep'").run(); await refresh();
  hook().tap(chip('Jeep')); await settle();
  assert.deepEqual([count(), hook().question.kind], [2, 'category']);
  await hook().setChip({ id: 'quick-jeep', name: 'Jeep', category: 'Bills', amountCentavos: 1500 }); await settle();
  assert.equal(news().saved.record.category, 'Bills'); assert.equal(count(), 3);

  // The last wallet was deleted: Cash pays. No wallet is set up: the way to one, and no expense.
  preferences = { lastExpenseWalletId: 'deleted' }; hook().tap(chip('Jeep')); await settle();
  assert.equal(news().saved.record.walletId, 'wallet-cash');
  // The record is deleted elsewhere: its Undo goes too.
  db.prepare('DELETE FROM transactions WHERE id=?').run(news().saved.record.id); await refresh();
  assert.equal(news(), null, 'Undo of a deleted record is gone');
  db.exec("DELETE FROM transactions; DELETE FROM balance_changes"); await refresh(); routes = [];
  hook().tap(chip('Jeep')); await settle();
  assert.equal(count(), 0); assert.deepEqual(routes.map(route => route.pathname ?? route), ['/wallets/[id]']);

  // Hidden: every amount text is a mask at once, and the choice is saved.
  const kept = []; startMoneyPrivacy(false, async hidden => { kept.push(hidden); });
  assert.equal(amountText(4500, false), '₱45.00'); toggleMoneyHidden(); await settle();
  assert.deepEqual([kept, amountText(4500, true)], [[true], HIDDEN_AMOUNT]);
  console.log('Quick add screen checks passed: tap, double tap, Undo, price, limit, failed save, deleted wallet, category and record, hidden money.');
  process.exit(0);
})().catch(error => { console.error(error); process.exit(1); });
