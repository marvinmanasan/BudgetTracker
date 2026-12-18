// Long histories stay fast: Activity's list for 10,000 fictional records with saved times.
// Before the shared time formatter this took about 2.9 s in Node; after, about 30 ms.
// The 1 s ceiling is generous so slow machines do not fail, but it catches that regression.
const assert = require('node:assert/strict');
const { createLoader } = require('./load-typescript.cjs');
const { activitySections, formatActivityTime } = createLoader()('src/lib/activity.ts');

const wallets = [{ id: 'wallet-cash', name: 'Cash', included: true, hidden: false }];
const transactions = Array.from({ length: 10000 }, (_, i) => ({
  id: `t${i}`, type: i % 10 ? 'expense' : 'income', amountCentavos: 100 + i, category: 'Food',
  date: `2026-${String(1 + (i % 12)).padStart(2, '0')}-10`, paymentMethod: 'Not specified', walletId: 'wallet-cash',
  createdAt: new Date(Date.UTC(2026, 0, 1) + i * 60000).toISOString(),
}));
const ledger = { wallets, transactions, transfers: [], changes: [] };

activitySections(ledger); // warm up
const started = performance.now();
const sections = activitySections(ledger);
const elapsed = performance.now() - started;
assert.equal(sections.reduce((sum, section) => sum + section.data.length, 0), 10000);
assert(elapsed < 1000, `Activity list for 10,000 records took ${elapsed.toFixed(0)} ms`);

// Same text as the platform's own time formatting.
const sample = transactions[0].createdAt;
assert.equal(formatActivityTime(sample), new Date(sample).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }));
const row = sections.flatMap(section => section.data).find(item => item.key === 'transaction-t0');
assert.equal(row.fields.find(field => field.label === 'Saved At').value, row.timeLabel, 'Detail and list show the same saved time');
console.log(`Activity speed check passed: 10,000 records in ${elapsed.toFixed(0)} ms, same time text as before.`);
