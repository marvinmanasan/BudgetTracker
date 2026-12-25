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
console.log('Entry start checks passed: amount, category, note and date from a link are checked, and bad ones are dropped.');
