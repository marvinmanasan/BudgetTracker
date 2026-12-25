// Add Expense opened with values from a quick add or a loose day: only good values reach the form.
const assert = require('node:assert/strict');
const { createLoader } = require('./load-typescript.cjs');
const { entryStart } = createLoader()('src/lib/entry-params.ts');
const today = '2026-12-24', known = ['Jeepney', 'Food'];
const start = (params, choices = known) => entryStart(params, choices, today);

assert.deepEqual(start({}), { type: 'expense' }, 'A plain Add opens empty');
assert.deepEqual(start({ type: 'income' }), { type: 'income' });
assert.deepEqual(start({ type: 'transfer' }), { type: 'expense' }, 'An unknown type is an expense');

assert.deepEqual(start({ category: 'Food', amount: '12000', note: 'Lunch', date: '2026-12-20' }),
  { type: 'expense', category: 'Food', amount: '120.00', note: 'Lunch', date: '12-20-2026' }, 'Everything a quick add and a loose day send');
assert.equal(start({ amount: '5' }).amount, '0.05', 'The amount is in centavos');
for (const amount of ['0', '-5', '12.5', '1e3', ' 5', 'abc', '', '99999999999999999999', ['100', '200']]) assert.equal(start({ amount }).amount, undefined, `Not an amount: ${amount}`);

assert.equal(start({ date: '2026-12-24' }).date, '12-24-2026', 'Today is allowed');
assert.equal(start({ date: '2024-02-29' }).date, '02-29-2024');
for (const date of ['2026-12-25', '2026-02-30', '2026-2-3', '12-20-2026', 'soon', '', ['2026-12-20']]) assert.equal(start({ date }).date, undefined, `Not a past day: ${date}`);

assert.equal(start({ category: ' jeepney ' }).category, 'Jeepney', 'The saved name wins over the typed one');
assert.equal(start({ category: 'Gone' }).category, undefined, 'A category that no longer exists is not brought back');
assert.equal(start({ category: 'Gone' }, null).category, 'Gone', 'Before the choices are read, the name is kept and shown');
assert.equal(start({ category: 'Everything else' }, null).category, undefined, 'A reserved name is never a category');
for (const category of ['', '   ', 'x'.repeat(81), ['Food']]) assert.equal(start({ category }, null).category, undefined);

assert.equal(start({ note: '  Jeep  ' }).note, 'Jeep');
for (const note of ['', '   ', 'x'.repeat(501), ['a']]) assert.equal(start({ note }).note, undefined);
// A bill or a record to copy fills in everything from the saved records, never from the link.
const bill = { id: 'b1', name: 'Internet', amountCentavos: 129900, category: 'Food', walletId: 'gcash', dueDay: 23, remind: true, startMonth: '2026-12', createdOn: '2026-12-01', endedOn: null };
const transactions = [{ id: 't1', type: 'income', amountCentavos: 26800, category: 'Jeepney', note: 'Hi', date: '2026-12-21', paymentMethod: 'Not specified', walletId: 'cash' }];
const from = (params, bills = { bills: [bill], months: [] }) => entryStart(params, known, today, { bills, transactions });
const retired = { ...bill, category: 'Travel' };
const payment = from({ bill: bill.id, month: '2026-12', category: 'Food' }, { bills: [retired], months: [] });
assert.equal(payment.category, 'Travel', 'Record Payment keeps the saved category after removal');
assert.equal(payment.amount, '1,299.00');
assert.equal(start({ category: 'Travel' }).category, undefined, 'A link cannot supply a removed category');
const paying = from({ bill: 'b1', month: '2026-12', amount: '1' });
assert.deepEqual({ ...paying, bill: paying.bill?.bill.id }, { type: 'expense', amount: '1,299.00', category: 'Food', note: 'Internet', walletId: 'gcash', bill: 'b1' });
for (const params of [{ bill: 'gone', month: '2026-12' }, { bill: 'b1' }, { bill: 'b1', month: '2026-13' }]) assert.deepEqual(from(params), { type: 'expense' }, 'An unknown bill opens an empty form');
assert.deepEqual(from({ copy: 't1' }), { type: 'income', amount: '268.00', category: 'Jeepney', note: 'Hi', walletId: 'cash', copyOf: { category: 'Jeepney', date: '2026-12-21' } }, 'A copy is dated today, not like the first one');
assert.deepEqual(from({ copy: 'gone', type: 'income' }), { type: 'income' });

for (const type of ['income', 'expense']) {
  const original = { ...transactions[0], type, category: 'Travel', note: 'x'.repeat(501) };
  const copy = entryStart({ copy: original.id, category: 'Food', note: 'Other' }, known, today, { bills: null, transactions: [original] });
  assert.equal(copy.category, original.category);
  assert.equal(copy.note, original.note);
  assert.equal(copy.type, type);
  assert.equal(copy.date, undefined);
  assert.deepEqual(start({ category: original.category, note: original.note }), { type: 'expense' });
}

// Links from the menu of the app icon.
const { shortcutType } = createLoader()('src/lib/shortcut-link.ts');
assert.deepEqual(['budgettracker://entry?type=expense', 'budgettracker:///entry?type=income', '/entry?type=income'].map(shortcutType), ['expense', 'income', 'income']);
for (const link of ['budgettracker://entry', 'budgettracker://entry?type=transfer', 'budgettracker://entry?type=expense&amount=5', 'budgettracker://wallets', '']) assert.equal(shortcutType(link), null, link);
const kotlin = require('node:fs').readFileSync('modules/bulsa-shortcuts/android/src/main/java/bulsa/shortcuts/BulsaShortcutsModule.kt', 'utf8');
assert(kotlin.includes('"budgettracker://entry?type=$type"') && kotlin.includes('"expense", "Add Expense"') && kotlin.includes('"income", "Add Income"'), 'The menu sends the links that are read here');
assert.equal(require('../app.json').expo.scheme, 'budgettracker');
console.log('Entry start checks passed: amount, category, note and date from a link are checked, and bad ones are dropped.');
