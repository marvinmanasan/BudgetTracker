// The phone reminds the day before a bill and on the day, without amounts.
const assert = require('node:assert/strict');
const { createLoader } = require('./load-typescript.cjs');
const { billNotices } = createLoader()('src/lib/bill-notices.ts');
const bill = (id, name, dueDay, extra = {}) => ({ id, name, dueDay, amountCentavos: 129900, category: 'Bills', startMonth: '2026-12', remind: true, endedOn: null, ...extra });
const list = (bills, { months = [], today = '2026-12-10', locked = false, transactions = [] } = {}) => billNotices({ bills, months }, transactions, today, locked);
const net = list([bill('a', 'Internet', 15)]);
assert.deepEqual(net.slice(0, 2).map(({ date, title }) => [date, title]), [['2026-12-14', 'Internet is due tomorrow'], ['2026-12-15', 'Internet is due today']]);
assert.equal(net.length, 6, 'This month and the next two'); assert.deepEqual(net.map(item => item.id), [0, 1, 2, 3, 4, 5]);
assert(!/1,?299|₱/.test(JSON.stringify(net)));
assert(!JSON.stringify(list([bill('a', 'Internet', 15)], { locked: true })).includes('Internet'), 'App Lock keeps the name');
assert.deepEqual(list([bill('a', 'Internet', 15), bill('b', 'Water', 15)])[0], { id: 0, date: '2026-12-14', title: '2 bills are due tomorrow', text: 'Internet, Water' });
assert.deepEqual(list([bill('a', 'Internet', 15, { remind: false })]), []); assert.deepEqual(list([bill('a', 'Internet', 15, { endedOn: '2026-12-01' })]), []);
assert.equal(list([bill('a', 'Internet', 15)], { today: '2026-12-15' })[0].title, 'Internet is due today', 'What is over is left out');
const paid = { billId: 'a', month: '2026-12', status: 'paid', transactionId: 'x', movedTo: null };
assert.equal(list([bill('a', 'Internet', 15)], { months: [paid], transactions: [{ id: 'x', type: 'expense', date: '2026-12-09' }] })[0].date, '2027-01-14', 'A paid bill is quiet');
assert.equal(list([bill('a', 'Internet', 15)], { months: [{ billId: 'a', month: '2026-12', status: null, transactionId: null, movedTo: '2026-12-20' }] })[0].date, '2026-12-19', 'A moved bill moves its reminder');
assert(list(Array.from({ length: 100 }, (_, i) => bill(`${i}`, `B${i}`, i % 28 + 1))).length <= 60);
console.log('bill notices ok');
