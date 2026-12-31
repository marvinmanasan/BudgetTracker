// A tap on the widget saves once, by the same rules as in Bulsa, and can be taken back.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { createLoader } = require('./load-typescript.cjs');
const saved = [], removed = [], messages = [];
let preferences, chips, balance, refreshed = 0, failing = false, open = null;
const load = createLoader({
  'react-native': { AppRegistry: { registerHeadlessTask: name => assert.equal(name, 'BulsaWidget') } },
  '../hooks/ledger-store': { ledgerResource: { get: () => ({ data: open }) } }, '../hooks/shared-store': { refreshAllSharedData: async () => { refreshed++; } },
  '../storage/choices': { getChoices: async () => [] }, '../storage/preferences': { getPreferences: async () => preferences }, '../storage/quick-adds': { getQuickAdds: async () => chips },
  '../storage/transactions': { saveTransaction: async record => { if (failing) throw new Error('Disk full.'); saved.push(record); }, deleteTransactionWithLedger: async (id, name, expected) => { if (failing) throw new Error('x'); removed.push([id, name, expected]); } },
  '../storage/wallets': { getLedger: async () => ({ wallets: [{ id: 'wallet-cash', name: 'Cash', included: true, hidden: false }], transactions: [], transfers: [], changes: [{ id: 'o', walletId: 'wallet-cash', kind: 'opening', deltaCentavos: balance, targetCentavos: balance, date: '2026-01-01', reason: '' }] }) },
  './widget': { showWidgetMessage: async (text, undo = '') => { messages.push({ text, undo }); } },
});
const reset = () => { preferences = { appLock: false }; balance = 10000; chips = [{ id: 'jeep', name: 'Jeep', category: 'Transport', amountCentavos: 1300, position: 0, confirmed: true, needsCategory: false }]; };
(async () => {
  const { runWidgetTap } = load('src/services/widget-task.ts'); let now = 1e6; const tap = (value = 'jeep', action = 'add') => runWidgetTap({ action, value }, now += 5000);
  reset(); await tap();
  assert.equal(saved.length, 1); assert.equal(saved[0].amountCentavos, 1300); assert.equal(saved[0].walletId, 'wallet-cash');
  assert.equal(messages[0].text, 'Jeep ₱13 saved to Cash.'); assert.deepEqual(JSON.parse(messages[0].undo), saved[0]); assert.equal(refreshed, 0);
  await runWidgetTap({ action: 'add', value: 'jeep' }, now + 300); assert.equal(saved.length, 1, 'A double tap saves once');
  open = {}; await tap(messages[0].undo, 'undo'); assert.deepEqual(removed[0], [saved[0].id, 'bulsa.db', JSON.parse(messages[0].undo)], 'Undo takes back that record only, and only unchanged'); assert.equal(refreshed, 1, 'An open Bulsa shows it');
  assert.equal(messages.at(-1).undo, '');
  preferences.appLock = true; await tap(); assert.equal(saved.length, 1, 'App Lock: nothing is saved'); assert.equal(messages.at(-1).text, 'Open Bulsa first.');
  reset(); balance = 100; await tap(); assert.equal(saved.length, 1); assert.match(messages.at(-1).text, /Not enough money for Jeep. Nothing was saved/);
  reset(); chips[0].confirmed = false; await tap(); assert.equal(saved.length, 1); assert.match(messages.at(-1).text, /Open Bulsa to finish/);
  reset(); chips = []; await tap(); assert.equal(saved.length, 1);
  reset(); failing = true; await tap(); assert.equal(messages.at(-1).text, 'Not saved. Disk full.'); assert.equal(messages.at(-1).undo, '');
  failing = false; await runWidgetTap({ action: 'add', value: 'jeep' }, now + 200); assert.equal(saved.length, 2, 'After an error the next tap counts');
  const kotlin = fs.readFileSync('modules/bulsa-widget/android/src/main/java/bulsa/widget/BulsaWidgetModule.kt', 'utf8');
  assert(kotlin.includes('return START_NOT_STICKY') && !/return super\.onStartCommand/.test(kotlin), 'Android never repeats a tap');
  assert(fs.readFileSync('index.js', 'utf8').indexOf('widget-task') < fs.readFileSync('index.js', 'utf8').indexOf('expo-router/entry'));
  console.log('widget task ok');
})().catch(error => { console.error(error); process.exit(1); });
