// The taps of the savings screens on a real database: the goal holds the right sum each time, and wallets never move.
const assert = require('node:assert/strict'), { DatabaseSync } = require('node:sqlite'), { createLoader } = require('./load-typescript.cjs');
const db = new DatabaseSync(':memory:');
let clock = 0, failWrite = false, feedbacks = [];
performance.now = () => clock;
global.setTimeout = () => 0; global.clearTimeout = () => {};
let data = null; const listeners = [];
const load = createLoader({
  react: { useSyncExternalStore: (_, get) => get() }, 'react-native': { AccessibilityInfo: { getRecommendedTimeoutMillis: async ms => ms } },
  '../services/feedback': { feedback: kind => feedbacks.push(kind) },
  './daily-store': { showSaved: (_, saved) => { data = saved; listeners.forEach(listener => listener()); } },
  './use-savings': { savingsResource: { get: () => ({ data }), subscribe: listener => { listeners.push(listener); return () => {}; } } },
  'expo-sqlite': { openDatabaseAsync: async () => ({
    execAsync: async sql => db.exec(sql),
    runAsync: async (sql, ...args) => { const result = db.prepare(sql).run(...args); if (failWrite) throw Error('interrupted'); return result; },
    getFirstAsync: async (sql, ...args) => db.prepare(sql).get(...args) ?? null, getAllAsync: async (sql, ...args) => db.prepare(sql).all(...args), closeAsync: async () => {},
    withTransactionAsync: async work => { db.exec('BEGIN'); try { await work(); db.exec('COMMIT'); } catch (error) { db.exec('ROLLBACK'); throw error; } },
  }) },
});
const storage = load('src/storage/savings.ts'), taps = load('src/hooks/savings-undo.ts'), { alkansya } = load('src/lib/alkansya.ts'), { iponCard } = load('src/lib/ipon.ts');
const saved = id => db.prepare('SELECT COALESCE(SUM(amountCentavos),0) AS sum FROM savings_contributions WHERE goalId=?').get(id).sum;
const wallets = () => JSON.stringify(['wallets', 'transactions', 'balance_changes', 'transfers'].map(table => db.prepare(`SELECT * FROM ${table}`).all()));
const goal = id => data.goals.find(row => row.id === id), later = work => { clock += 1000; return work(); };
(async () => {
  const trip = { id: 'trip', title: 'Trip', targetCentavos: 100000 };
  data = await storage.saveSavingsGoalWithState(trip);
  // An almost empty wallet: savings are records of their own, so there is always "enough".
  db.prepare("INSERT INTO balance_changes(id,walletId,kind,deltaCentavos,date,reason) VALUES('open','wallet-cash','opening',100,'2026-01-01','')").run();
  const before = wallets();
  // A double tap saves one coin.
  const [one, two] = await later(() => Promise.all([taps.dropCoin(trip, 5000), taps.dropCoin(trip, 5000)]));
  assert.deepEqual([one, two, saved('trip')], [true, false, 5000]);
  await later(() => taps.dropCoin(trip, 20000)); assert.equal(saved('trip'), 25000);
  await taps.undoSavings(); assert.equal(saved('trip'), 5000, 'Undo takes back the newest coin only'); assert.equal(await taps.undoSavings(), false); assert.equal(saved('trip'), 5000);
  // An interrupted save or Undo changes nothing.
  failWrite = true; assert.equal(await later(() => taps.dropCoin(trip, 20000)), false); assert.equal(saved('trip'), 5000); failWrite = false;
  await later(() => taps.dropCoin(trip, 20000)); failWrite = true; assert.equal(await taps.undoSavings(), false); assert.equal(saved('trip'), 25000); failWrite = false; assert.equal(await taps.undoSavings(), true); assert.equal(saved('trip'), 5000);
  // The last coin is exact. Breaking keeps every record, and nothing goes into or out of a broken one.
  assert.equal(await later(() => taps.breakOpen('trip')), false, 'Not reached yet'); assert.equal(goal('trip').brokenOn, undefined);
  const left = alkansya(trip, saved('trip')).remainingCentavos; assert.equal(left, 95000);
  await later(() => taps.dropCoin(trip, left)); assert.equal(saved('trip'), 100000);
  await later(() => taps.breakOpen('trip')); assert(goal('trip').brokenOn); assert.equal(saved('trip'), 100000); assert.equal(await taps.undoSavings(), false);
  assert.equal(await later(() => taps.dropCoin(trip, 5000)), false); assert.equal(saved('trip'), 100000);
  await later(() => taps.openAgain('trip')); assert.equal(goal('trip').brokenOn, undefined); assert.equal(saved('trip'), 100000);
  data = await storage.deleteSavingsContributionWithState(data.contributions.find(row => row.amountCentavos === 5000)); assert.equal(saved('trip'), 95000);
  assert.equal(alkansya(trip, 95000).state, 'filling', 'Deleting a record lowers a full alkansya');
  // The ipon: started once, punched in order, undone, finished at ₱68,900.
  await later(() => Promise.all([taps.startIponCard('grows', 5000), taps.startIponCard('grows', 5000)])); const ipons = data.goals.filter(row => row.kind === 'ipon'); assert.equal(ipons.length, 1); const id = ipons[0].id;
  assert.equal(await later(() => taps.punchWeek(id, 2, 10000)), false); db.prepare("UPDATE savings_goals SET startedOn='2020-01-06' WHERE id=?").run(id); // Long enough ago for every week to be open.
  assert.equal(await later(() => taps.startIponCard('grows', 5000)), false, 'One runs at a time');
  await later(() => taps.punchWeek(id, 1, 5000)); await later(() => taps.punchWeek(id, 2, 10000)); assert.equal(saved(id), 15000);
  await taps.undoSavings(); assert.equal(saved(id), 5000); assert.equal(iponCard(goal(id), data.contributions, '2026-12-15').nextWeek, 2);
  assert.equal(await later(() => taps.punchWeek(id, 5, 25000)), false, 'Weeks are paid in order'); assert.equal(saved(id), 5000);
  for (let week = 2; week <= 52; week++) await later(() => taps.punchWeek(id, week, week * 5000));
  assert.equal(saved(id), 6890000); assert.equal(iponCard(goal(id), data.contributions, '2026-12-15').state, 'finished');
  await later(() => taps.breakOpen(id)); assert(goal(id).brokenOn); assert.equal(await later(() => taps.startIponCard('grows', 5000)), true, 'A broken ipon makes room for the next');
  assert.equal(await later(() => taps.openAgain(id)), false, 'It stays closed while the new one runs');
  // Any amount: coins go to the card, the first one keeps the week, and Undo opens it again.
  const next = data.goals.find(row => row.kind === 'ipon' && !row.brokenOn); data = await storage.deleteSavingsGoalWithState(next, []);
  await later(() => taps.startIponCard('any', 0)); const free = data.goals.find(row => row.plan === 'any'), today = free.startedOn, weekly = () => iponCard(free, data.contributions, today).weekly;
  await later(() => taps.dropCoin(free, 500)); await later(() => taps.dropCoin(free, 2000)); assert.deepEqual([weekly().weekCentavos, weekly().streak], [2500, 1]);
  await taps.undoSavings(); assert.deepEqual([weekly().weekCentavos, weekly().streak], [500, 1]);
  assert.equal(saved('trip'), 95000); assert.equal(wallets(), before, 'No tap on the savings screens moves wallet money');
  console.log('Savings money passed: coins, double taps, Undo, interrupted writes, breaking, opening again, 52 weeks; wallets unchanged.');
})().catch(error => { console.error(error); process.exitCode = 1; });
