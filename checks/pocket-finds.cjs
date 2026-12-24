// The one true fact after a quick add, or nothing when there is nothing useful to say.
const assert = require('node:assert/strict');
const { pocketFind, ordinal, chipWord } = require('./load-typescript.cjs').createLoader()('src/lib/pocket-finds.ts');

let next = 0;
const row = (date, amountCentavos = 1300, note = 'Jeep', more = {}) => ({ id: `e${next++}`, type: 'expense', amountCentavos, category: 'Transport', date, paymentMethod: 'Cash', walletId: 'w', note, ...more });
const find = (earlier, record) => pocketFind({ wallets: [], transfers: [], changes: [], transactions: [...earlier, record] }, record);
const today = '2026-12-31', times = (count, make) => Array.from({ length: count }, (_, i) => make(i));

// The week runs Monday to Sunday, also across a new year (December 28 to January 3).
assert.deepEqual(find(times(8, () => row('2026-12-28')), row(today)), { text: '9th ride this week, ₱117 so far', hiddenText: '9th ride this week' });
assert.equal(find([row('2026-12-31')], row('2027-01-01')).text, '2nd ride this week, ₱26 so far');
assert.equal(find([row('2026-12-27')], row('2026-12-28')), null, 'Sunday belongs to last week');
assert.equal(find([row('2028-02-28')], row('2028-02-29', 1350)).text, '2nd ride this week, ₱26.50 so far');

// First ever, first this week, undone or unrelated records: nothing to say.
assert.equal(find([], row(today)), null);
const only = row(today);
assert.equal(pocketFind({ wallets: [], transfers: [], changes: [], transactions: [] }, only), null, 'The records may not hold it yet');
assert.equal(find([row(today, 100, 'Kape'), row(today, 100, '', { note: undefined }), row(today, 100, 'Jeep', { type: 'income' }), row('2027-01-02')], row(today)), null, 'Other notes, income and future records do not count');
assert.equal(find([row(today, 1300, ' jeep ')], row(today)).text, '2nd ride this week, ₱26 so far', 'A note typed by hand counts too');
assert.equal(pocketFind({ wallets: [], transfers: [], changes: [], transactions: [] }, row(today, 100, '', { note: undefined })), null);

// The usual amount: the middle of at least five earlier records, only when this one differs.
const old = (count, amount = 12000) => times(count, i => row(`2026-11-0${i + 1}`, amount, 'Lunch'));
assert.equal(find(old(4), row(today, 13500, 'Lunch')), null);
assert.deepEqual(find(old(5), row(today, 13500, 'Lunch')), { text: '₱15 more than your usual lunch', hiddenText: 'More than your usual lunch' });
assert.deepEqual(find(old(5), row(today, 9950, 'Lunch')), { text: '₱20.50 less than your usual lunch', hiddenText: 'Less than your usual lunch' });
assert.equal(find(old(5), row(today, 12000, 'Lunch')), null, 'The usual price is no news');
assert.equal(find([...old(5), row('2026-11-06', 999900, 'Lunch')], row(today, 13500, 'Lunch')).text, '₱15 more than your usual lunch', 'One feast does not move the usual');
assert.equal(find([...old(5), row(today, 12000, 'Lunch')], row(today, 13500, 'Lunch')).text, '2nd lunch this week, ₱255 so far', 'This week comes first');
assert.equal(find([row(today, Number.MAX_SAFE_INTEGER)], row(today)), null, 'A total past the safe range says nothing');

assert.deepEqual([1, 2, 3, 4, 10, 11, 12, 13, 20, 21, 22, 23, 101, 111, 112, 113, 121].map(ordinal), ['1st', '2nd', '3rd', '4th', '10th', '11th', '12th', '13th', '20th', '21st', '22nd', '23rd', '101st', '111th', '112th', '113th', '121st']);
assert.deepEqual(['Jeep', 'JEEP pauwi', 'MRT', 'UV Express', 'Kape', 'Milk Tea', 'Lunch', 'Netflix', 'GCash load', 'MRT load', 'Grab food', 'Busog meal'].map(chipWord),
  ['ride', 'ride', 'ride', 'ride', 'kape', 'milk tea', 'lunch', 'Netflix', 'GCash load', 'MRT load', 'Grab food', 'Busog meal']);
for (const find_ of [find(old(5), row(today, 13500, 'Lunch')), find([row(today)], row(today))]) assert.doesNotMatch(find_.hiddenText, /₱/);
console.log('Pocket find checks passed: week counts, usual amounts, ordinals, hidden amounts and silence.');
