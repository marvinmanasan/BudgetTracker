// Month wrap: a receipt that only prints what the records can prove, and prints no amount while hidden.
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { createLoader } = require('./load-typescript.cjs');
const { monthWrap, openedWrap, readyWrap, wrapLines, wrapMonths, wrapShortcutText } = createLoader()('src/lib/month-wrap.ts');

let id = 0;
const entry = (type, amountCentavos, date, category = 'Food') => ({ id: String(++id), type, amountCentavos, category, date, paymentMethod: 'Cash', walletId: 'w' });
const ledger = (transactions, more = {}) => ({ wallets: [], transactions, transfers: [], changes: [], ...more });
const saving = (amountCentavos, date) => ({ id: String(++id), goalId: 'g', amountCentavos, date, note: '' });
const wrap = (data, more = {}) => monthWrap({ month: '2026-11', data, contributions: [], daysSewn: 0, noSpendDays: 0, newPatches: [], ...more });
const text = (value, hidden = false) => wrapLines(value, hidden).map(line => `${line.label}: ${line.value}`);

// November 2026 starts on a Sunday: its full weeks are 2–8, 9–15, 16–22 and 23–29.
const november = ledger([
  entry('income', 2000000, '2026-11-15', 'Salary'),
  entry('expense', 10, '2026-11-01'), entry('expense', 300000, '2026-11-02'), entry('expense', 120050, '2026-11-08', 'Bills'),
  entry('expense', 85025, '2026-11-09'), entry('expense', 400000, '2026-11-16', 'Bills'), entry('expense', 100000, '2026-11-29'),
  entry('expense', 5, '2026-11-30'), entry('expense', 9999999, '2026-10-31'), entry('expense', 9999999, '2026-12-01'),
]);
let result = wrap(november, { contributions: [saving(150000, '2026-11-01'), saving(50025, '2026-11-30'), saving(1, '2026-12-01')], daysSewn: 24, starDays: 3, newPatches: ['Parol', '7-day streak'] });
assert.equal(result.title, 'November 2026');
assert.deepEqual(result.kept, { incomeCentavos: 2000000, expenseCentavos: 1005090, keptCentavos: 994910 });
assert.deepEqual(result.topCategory, { category: 'Bills', amountCentavos: 520050 });
assert.deepEqual(result.cheapestWeek, { startDate: '2026-11-09', endDate: '2026-11-15', amountCentavos: 85025 });
assert.equal(result.savedCentavos, 200025);
assert.deepEqual(text(result), [
  'You kept: ₱9,949.10', 'Top category: Bills, ₱5,200.50', 'Cheapest full week: November 9–15, ₱850.25', 'Savings: ₱2,000.25',
  'Days recorded: 24 of 30', 'Days within budget: 3', 'New patches: Parol, 7-day streak',
]);
assert.deepEqual(text(result, true), [
  'You kept: 49%', 'Top category: Bills, ₱••••', 'Cheapest full week: November 9–15, ₱••••', 'Savings: ₱••••',
  'Days recorded: 24 of 30', 'Days within budget: 3', 'New patches: Parol, 7-day streak',
]);
assert(!/₱[\d]/.test(text(result, true).join()), 'Hidden amounts leave no amount on the receipt');

// Kept, plainly.
result = wrap(ledger([entry('income', 100000, '2026-11-01'), entry('expense', 150050, '2026-11-02')]));
assert.deepEqual(wrapLines(result, false)[0], { id: 'kept', label: '', value: 'You spent ₱500.50 more than came in.' });
assert.deepEqual(wrapLines(result, true)[0], { id: 'kept', label: '', value: 'You spent more than came in.' });
result = wrap(ledger([entry('expense', 150050, '2026-11-02')]));
assert.equal(result.kept, null); assert(!wrapLines(result, false).some(line => line.id === 'kept'), 'No income: You kept is left out');
result = wrap(ledger([entry('income', 5000, '2026-11-02'), entry('expense', 5000, '2026-11-02')]));
assert.deepEqual([text(result)[0], text(result, true)[0]], ['You kept: ₱0', 'You kept: 0%']);
result = wrap(ledger([entry('income', 5000, '2026-11-02')]));
assert.deepEqual([text(result), text(result, true)], [['You kept: ₱50'], ['You kept: 100%']], 'Lines without data are left out');

// Full weeks are Monday to Sunday with all seven days in the month and at least one expense.
const weekOf = (month, ...dates) => wrap(ledger(dates.map(([date, amount]) => entry('expense', amount, date))), { month }).cheapestWeek;
assert.equal(weekOf('2026-11', ['2026-11-01', 1], ['2026-11-30', 1]), null, 'Cut weeks at the edges do not count');
assert.equal(weekOf('2026-11', ['2026-11-20', 500]).startDate, '2026-11-16', 'Weeks with nothing recorded are not called cheap');
assert.equal(weekOf('2026-11', ['2026-11-20', 500], ['2026-11-03', 500]).startDate, '2026-11-02', 'A tie goes to the earlier week');
assert.deepEqual(weekOf('2027-02', ['2027-02-28', 7]), { startDate: '2027-02-22', endDate: '2027-02-28', amountCentavos: 7 }, 'February 2027 is four full weeks');
assert.deepEqual(weekOf('2027-02', ['2027-02-01', 9]), { startDate: '2027-02-01', endDate: '2027-02-07', amountCentavos: 9 });
assert.equal(weekOf('2028-02', ['2028-02-29', 7]), null, 'February 29, 2028 is in a cut week');
assert.equal(weekOf('2028-02', ['2028-02-27', 7]).startDate, '2028-02-21');
assert.equal(weekOf('2026-12', ['2026-12-31', 7]), null, 'A week over the new year is not full');
assert.equal(text(wrap(ledger([]), { month: '2028-02', daysSewn: 29 }))[0], 'Days recorded: 29 of 29');
assert.equal(text(wrap(ledger([]), { month: '2027-02', daysSewn: 1 }))[0], 'Days recorded: 1 of 28');
assert.deepEqual(text(wrap(ledger([]))), []);

// Which months have a wrap: finished ones with a record.
const mixed = ledger([entry('expense', 1, '2026-12-24'), entry('expense', 1, '2026-10-02'), entry('income', 1, '2025-12-31'), entry('expense', 1, '2027-01-01')], {
  transfers: [{ id: 't', fromWalletId: 'a', toWalletId: 'b', amountCentavos: 1, date: '2026-08-01', note: '' }],
  changes: [{ id: 'c', walletId: 'a', kind: 'opening', deltaCentavos: 1, date: '2025-01-01', reason: '', targetCentavos: null }],
});
const months = (today, more = {}) => wrapMonths({ data: mixed, contributions: [saving(1, '2026-11-11')], today, ...more });
assert.deepEqual(months('2026-12-24'), ['2026-11', '2026-10', '2026-08', '2025-12'], 'Newest first; the open month and starting balances have no wrap');
assert.deepEqual(months('2026-12-31')[0], '2026-11');
assert.deepEqual(months('2027-01-01')[0], '2026-12', 'Ready on the first day, over the year change');
assert.deepEqual(months('2026-12-24', { noSpendDays: [{ date: '2026-09-09' }] }), ['2026-11', '2026-10', '2026-09', '2026-08', '2025-12'], 'A day marked as ₱0 is a record too');
assert.deepEqual(wrapMonths({ data: ledger([]), contributions: [], today: '2026-12-24' }), []);

// Ready until it was opened once.
const list = months('2026-12-24');
assert.equal(readyWrap(list, '2026-12-24', null), '2026-11');
assert.equal(readyWrap(list, '2026-12-24', '2026-10'), '2026-11');
assert.equal(readyWrap(list, '2026-12-24', '2026-11'), null);
assert.equal(readyWrap(['2026-10'], '2026-12-01', null), null, 'Last month had no records');
assert.equal(readyWrap(['2026-12'], '2027-01-01', '2026-11'), '2026-12');
assert.equal(openedWrap(null, '2026-10'), '2026-10');
assert.equal(readyWrap(list, '2026-12-24', openedWrap(null, '2026-10')), '2026-11', 'Opening an earlier month leaves the new one ready');
assert.equal(openedWrap('2026-11', '2026-10'), '2026-11', 'Opening an earlier month never makes a later one ready again');
assert.equal(openedWrap('2026-10', '2026-11'), '2026-11');
assert.equal(wrapShortcutText(list, '2026-12-24', null), 'November wrap, ready to open');
assert.equal(wrapShortcutText(list, '2026-12-24', '2026-11'), 'November wrap');
assert.equal(wrapShortcutText(['2025-12'], '2026-12-24', null), 'December 2025 wrap', 'A month of another year names the year');
assert.equal(wrapShortcutText(['2026-12'], '2027-01-01', null), 'December wrap, ready to open');
assert.equal(wrapShortcutText([], '2026-12-24', null), 'First wrap on January 1');

const huge = Number.MAX_SAFE_INTEGER;
assert.throws(() => wrap(ledger([entry('income', huge, '2026-11-01'), entry('income', huge, '2026-11-01')])), /safe/);
assert.throws(() => wrap(ledger([]), { contributions: [saving(huge, '2026-11-01'), saving(1, '2026-11-01')] }), /safe/);
assert.throws(() => wrap(ledger([]), { month: '2026-13' }), /real calendar date/);

const many = ledger(Array.from({ length: 10000 }, (_, i) => entry(i % 9 ? 'expense' : 'income', 100 + i, `2026-${String(1 + i % 12).padStart(2, '0')}-${String(1 + i % 28).padStart(2, '0')}`, `C${i % 30}`)));
const start = performance.now();
const manyMonths = wrapMonths({ data: many, contributions: [], today: '2026-12-24' }); wrapLines(wrap(many), true);
const took = performance.now() - start;
assert.equal(manyMonths.length, 11);
assert(took < 250, `10,000 records took ${took.toFixed(1)} ms`);
console.log(`Month wrap checks passed: receipt lines, hidden amounts, full weeks, ready and earlier months. 10,000 records in ${took.toFixed(1)} ms.`);
