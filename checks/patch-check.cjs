// New patches are looked for quietly: once per copy of the records, when the phone is idle, after
// Undo has ended, and only with copies that belong together.
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { createLoader } = require('./load-typescript.cjs');
const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

// A clock that this check moves.
let now = 0, nextId = 1; const timers = new Map(), idles = new Map();
const real = { setTimeout, clearTimeout, now: performance.now.bind(performance) };
globalThis.setTimeout = (run, ms = 0) => { const id = nextId++; timers.set(id, { run, at: now + ms }); return id; };
globalThis.clearTimeout = id => timers.delete(id);
globalThis.requestIdleCallback = run => { const id = nextId++; idles.set(id, run); return id; };
globalThis.cancelIdleCallback = id => idles.delete(id);
performance.now = () => now;
const pass = async ms => { const end = now + ms; for (;;) { const due = [...timers].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0]; if (!due) break; now = Math.max(now, due[1].at); timers.delete(due[0]); due[1].run(); await flush(); } now = end; };
const rest = async () => { const waiting = [...idles.values()]; idles.clear(); waiting.forEach(run => run()); await flush(); };

let version = 1, today = '2026-12-10', adds = [], failAdd = false;
const resource = first => { let data = first, error = '', readAt = version; const listeners = new Set(); return {
  get: () => ({ data, error }), subscribe: run => { listeners.add(run); return () => listeners.delete(run); }, listeners,
  put(next) { data = next; readAt = 0; listeners.forEach(run => run()); }, fail(text) { error = text; }, onRead: null,
  async refreshIfStale() { if (readAt === version) return; readAt = version; if (this.onRead) { data = this.onRead(); this.onRead = null; } },
}; };
const day = (n, more = {}) => ({ id: `r${n}`, type: 'expense', amountCentavos: 100, category: 'Food', date: `2026-12-${String(n).padStart(2, '0')}`, walletId: 'w', ...more });
const ledgerOf = days => ({ wallets: [], transactions: days.map(n => day(n)), transfers: [], changes: [] });
const resources = { ledger: resource(ledgerOf([1, 2, 3])), savings: resource({ goals: [], contributions: [] }), noSpend: resource([]), rules: resource([]), limits: resource([]), periods: resource([]), bills: resource({ bills: [], months: [] }), patches: resource([]), kept: resource([]) };
let appState, factsMade = 0;
const threadsSeen = new Set();
const plain = createLoader()('src/lib/patches.ts'), threads = createLoader()('src/lib/thread.ts');
const load = createLoader({
  'react-native': { AppState: { addEventListener: (_, run) => { appState = run; return { remove() { appState = null; } }; } } },
  '../lib/validation': { localDate: () => today }, '../storage/data-version': { dataVersion: () => version },
  '../lib/patches': { ...plain, patchFacts: records => { factsMade++; return plain.patchFacts(records); } },
  '../lib/thread': { ...threads, sharedThreadIndex: (...all) => { const index = threads.sharedThreadIndex(...all); threadsSeen.add(index); return index; } },
  '../storage/patches': { addEarnedPatches: async (ids, date) => { if (failAdd) throw new Error('disk'); adds.push([ids, date]); version++; return [...resources.patches.get().data, ...ids.map(patchId => ({ patchId, earnedOn: date, sewnOn: null }))]; } },
  './daily-store': { billsResource: resources.bills, dayAmountsResource: resources.kept, noSpendResource: resources.noSpend, patchesResource: resources.patches, showSaved: (target, saved) => target.put(saved) },
  './ledger-store': { ledgerResource: resources.ledger }, './use-monthly-limit': { monthlyLimitsResource: resources.limits },
  './shared-data': {}, './use-budget-periods': { budgetPeriodsResource: resources.periods }, './use-savings': { savingsResource: resources.savings }, './use-spending-limits': { spendingLimitsResource: resources.rules },
});
const { startPatchCheck, holdPatchCheck, sharedPatchFacts } = load('src/hooks/patch-check.ts'), { readThread } = load('src/hooks/use-thread.ts');
const save = days => { version++; resources.ledger.put(ledgerOf(days)); };

(async () => {
  // Before it starts, a hold does nothing at all.
  holdPatchCheck(10)(); assert.equal(timers.size, 0);
  const stop = startPatchCheck();
  assert.equal(factsMade, 0, 'Nothing is worked out at start'); await pass(1200); assert.equal(factsMade, 0, 'Not before the phone is idle');
  await rest(); assert.equal(factsMade, 1); assert.deepEqual(adds, []);
  // The same copies are not looked at again.
  appState('active'); await pass(5000); await rest(); assert.equal(factsMade, 1);

  // Undone within 5 seconds: no patch, although the seventh day was there for a moment.
  let release = holdPatchCheck(5000); save([1, 2, 3, 4, 5, 6, 7]);
  await pass(4000); await rest(); assert.equal(factsMade, 1, 'Undo is still showing');
  save([1, 2, 3, 4, 5, 6]); release(); release(); await pass(1200); await rest();
  assert.deepEqual(adds, [], 'An undone quick add earns nothing');
  // Kept: the patch is there once Undo ended by itself.
  holdPatchCheck(5000); save([1, 2, 3, 4, 5, 6, 7]); await pass(4999); await rest(); assert.deepEqual(adds, []);
  await pass(1300); await rest(); assert.deepEqual(adds, [[['streak-7', 'parol'], '2026-12-10']]); assert.equal(resources.patches.get().data.length, 2, 'Shown at once');
  adds = []; appState('active'); await pass(1300); await rest(); assert.deepEqual(adds, [], 'Earned once'); 
  // Two holds: the longer one counts. An endless one waits for its release.
  const first = holdPatchCheck(1000), endless = holdPatchCheck(Infinity); version++; resources.savings.put({ goals: [], contributions: [{ goalId: 'g', amountCentavos: 1000000, date: '2026-12-08' }] });
  await pass(60000); first(); await pass(60000); await rest(); assert.deepEqual(adds, []);
  endless(); await pass(1200); await rest(); assert.deepEqual(adds.map(([ids]) => ids), [['saved-10000']]); adds = [];

  // An undone record that comes in while the check already waits for the phone is not lost or doubled.
  save([1, 2, 3, 4, 5, 6, 7, 8]); await pass(1200); assert.equal(idles.size, 1); save([1, 2, 3, 4, 5, 6, 7, 8, 9]); assert.equal(idles.size, 0, 'A new save starts the wait again'); await pass(1200); await rest();

  // A full reset empties the patches first. The old records must not earn them back.
  version++; resources.patches.put([]); resources.ledger.onRead = () => ledgerOf([]); resources.savings.onRead = () => ({ goals: [], contributions: [] });
  appState('active'); await pass(1200); await rest(); assert.deepEqual(adds, [], 'Only copies that belong together are looked at');

  // A save that could not be kept is tried again, without an error for the user.
  failAdd = true; save([1, 2, 3, 4, 5, 6, 7]); await pass(1200); await rest(); failAdd = false; appState('active'); await pass(1200); await rest(); assert.equal(adds.length, 1); adds = [];
  // A copy that could not be read: no guess.
  resources.patches.put([]); await flush(); version++; resources.rules.fail('x'); appState('active'); await pass(1200); await rest(); assert.deepEqual(adds, []); resources.rules.fail('');
  // A new day can finish a month within its limit.
  resources.limits.put([{ month: '2026-12', limitCentavos: 100000 }]); version++; await pass(1200); await rest(); assert(!adds.flat(2).includes('under-limit')); adds = [];
  today = '2027-01-01'; appState('active'); await pass(1200); await rest(); assert(adds.flat(2).includes('under-limit'));
  stop(); assert.equal(timers.size + idles.size, 0); assert.equal(appState, null); assert.equal(resources.ledger.listeners.size, 0);

  // Every reader shares one thread, until a copy changes.
  const ledger = resources.ledger.get().data, savings = resources.savings.get().data; threadsSeen.clear();
  assert.equal(readThread(), readThread()); assert.equal(threadsSeen.size, 1);
  resources.limits.put([]); readThread(); assert.equal(threadsSeen.size, 2, 'A new limit changes the stars');

  // 10,000 records: far below one frame on this computer.
  performance.now = real.now;
  const many = Array.from({ length: 10000 }, (_, i) => ({ id: `m${i}`, type: i % 4 ? 'expense' : 'income', amountCentavos: 100 + i % 900, category: 'Food', walletId: 'w', date: `${2024 + i % 3}-${String(1 + i % 12).padStart(2, '0')}-${String(1 + i % 28).padStart(2, '0')}` }));
  const times = Array.from({ length: 9 }, () => { const start = real.now(); { resources.ledger.put({ ...ledger, transactions: many }); sharedPatchFacts({ ledger: resources.ledger.get().data, savings, thread: readThread(), rules: [], monthlyLimits: [{ month: '2024-01', limitCentavos: 1 }], today }); } return real.now() - start; }).sort((a, b) => a - b);
  console.log(`Patch check with 10,000 records: ${times[4].toFixed(1)} ms (middle of 9 runs)`);
  assert(times[4] < 50, 'Within the limit for all new calculations');
  console.log('Patch check checks passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
