// Early warnings: each mark once a period, right after the expense that reached it. And low wallet amounts.
const assert = require('node:assert/strict');
const load = require('./load-typescript.cjs').createLoader();
const { limitWarning, lowNow, NO_WARNINGS } = load('src/lib/limit-warnings.ts');
const { validatePreferences, repairPreferences, DEFAULT_PREFERENCES } = load('src/lib/preferences.ts');

const spent = (id, pesos, more = {}) => ({ id, type: 'expense', amountCentavos: pesos * 100, category: 'Food', date: '2026-12-22', paymentMethod: 'x', walletId: 'cash', createdAt: '2026-12-22', ...more });
const ledger = (...transactions) => ({ wallets: [{ id: 'cash', name: 'Cash', included: 1, hidden: 0 }], transactions, transfers: [], changes: [{ id: 'o', walletId: 'cash', kind: 'opening', deltaCentavos: 2000000, date: '2026-01-01', reason: '', createdAt: '' }] });
const none = { rules: [], periods: [], monthlyLimitCentavos: 1000000, monthlyAllocations: [] }, both = { at80: true, at90: true, categories: false };
const ask = (rows, more = {}) => limitWarning({ data: ledger(...rows), record: rows.at(-1), limits: none, settings: both, shown: [], lowAmounts: [], ...more });
const say = (rows, more, hidden = false) => ask(rows, more)?.say(hidden) ?? null;

assert.equal(say([spent('a', 7000), spent('b', 999)]), null, 'Just under 80%');
assert.equal(say([spent('a', 7000), spent('b', 1000)]), '80% of limit used. ₱2,000.00 left.', 'Exactly 80%');
assert.equal(say([spent('a', 8894.5), spent('b', 120)]), '90% of limit used. ₱985.50 left.', 'As drawn');
assert.equal(say([spent('a', 8894.5), spent('b', 120)], {}, true), '90% of limit used. ₱985.50 left.', 'Hidden balances leave limits alone');
assert.equal(say([spent('a', 100), spent('b', 9000)]), '90% of limit used. ₱900.00 left.', 'Both marks at once: only the higher one is said');
assert.deepEqual(ask([spent('a', 100), spent('b', 9000)]).keys, ['month/2026-12-01/1000000//80', 'month/2026-12-01/1000000//90'], 'and both count as said');
assert.equal(say([spent('a', 9100), spent('b', 100)]), null, 'Already past the mark');
assert.equal(say([spent('a', 5000), spent('b', 6000)]), '₱1,000 over your limit.'); assert.equal(say([spent('a', 5000), spent('b', 6000)], {}, true), '₱1,000 over your limit.');
assert.equal(say([spent('a', 5000), spent('b', 5000)]), 'All of your limit is used.');
assert.equal(say([spent('a', 5000), spent('b', 4500)], { settings: NO_WARNINGS }), null, 'Off');
assert.equal(say([spent('a', 5000), spent('b', 3200)], { settings: { ...both, at80: false } }), null); assert.equal(say([spent('a', 5000), spent('b', 4500)], { settings: { ...both, at90: false } }), '80% of limit used. ₱500.00 left.');
// Once a period: after a delete the same mark stays quiet. A new month or a new amount starts again.
const keys = ask([spent('a', 7000), spent('b', 1000)]).keys;
assert.equal(say([spent('a', 7000), spent('b', 1000)], { shown: keys }), null);
assert.match(say([spent('a', 7000, { date: '2027-01-02' }), spent('b', 1000, { date: '2027-01-03' })], { shown: keys }), /^80%/);
assert.match(say([spent('a', 6000), spent('b', 3000)], { shown: keys, limits: { ...none, monthlyLimitCentavos: 1100000 } }), /^80%/);
assert.equal(say([spent('a', 5000), spent('b', 4500)], { shown: ask([spent('a', 5000), spent('b', 4500)]).keys }), null);
assert.equal(say([spent('a', 5000), spent('b', 4500)], { limits: { ...none, monthlyLimitCentavos: null } }), null, 'No limit'); assert.equal(say([spent('b', 45)], { limits: { ...none, monthlyLimitCentavos: 0 } }), null, 'A zero limit has nothing to be early for');
// Categories have their own switch.
const food = { ...none, monthlyAllocations: [{ category: 'Food', limitCentavos: 200000 }] };
assert.equal(say([spent('a', 1000), spent('b', 700)], { limits: food }), null);
assert.equal(say([spent('a', 1000), spent('b', 700)], { limits: food, settings: { ...both, categories: true } }), '80% of Food limit used. ₱300.00 left.');
assert.equal(say([spent('a', 7000, { category: 'Bills' }), spent('b', 1700)], { limits: food, settings: { ...both, categories: true } }), '80% of limit used. ₱1,300.00 left. 80% of Food limit used. ₱300.00 left.');

// A wallet that drops below its own amount says so once, on the way down.
const low = [{ walletId: 'cash', amountCentavos: 250000, warn: true }];
assert.equal(say([spent('a', 17000), spent('b', 897.5)], { settings: NO_WARNINGS, lowAmounts: low }), 'Cash is below ₱2,500.'); assert.equal(say([spent('a', 17000), spent('b', 897.5)], { settings: NO_WARNINGS, lowAmounts: low }, true), 'Cash is low.');
assert.equal(say([spent('a', 17000), spent('b', 500)], { settings: NO_WARNINGS, lowAmounts: low }), null, 'At the amount is not below'); assert.equal(say([spent('a', 17900), spent('b', 1)], { settings: NO_WARNINGS, lowAmounts: low }), null);
const wallet = balanceCentavos => ({ id: 'cash', balanceCentavos, configured: true });
assert.deepEqual([lowNow(low, wallet(249999)), lowNow(low, wallet(250000)), lowNow([{ ...low[0], warn: false }], wallet(0)), lowNow(null, wallet(0)), lowNow(low, { ...wallet(0), configured: false })], [250000, null, null, null, null]);

// The saved settings.
const keep = patch => validatePreferences({ ...DEFAULT_PREFERENCES, ...patch });
keep({ limitWarnings: both, limitWarningsShown: keys, overviewBills: false, overviewThread: false });
for (const bad of [{ limitWarnings: { at80: true } }, { limitWarnings: { ...both, at80: 1 } }, { limitWarnings: null }, { limitWarningsShown: [1] }, { limitWarningsShown: Array(61).fill('a') }, { overviewBills: 1 }]) assert.throws(() => keep(bad), /Invalid/);
assert.deepEqual(repairPreferences({ ...DEFAULT_PREFERENCES, limitWarnings: 'x', overviewBills: false }), { ...DEFAULT_PREFERENCES, overviewBills: false });
console.log('Limit warning checks passed: marks, once a period, categories, hidden money, low wallets and saved settings.');
