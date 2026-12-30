// Bills: due dates, what is still to pay before sahod, and saving them. A bill never moves money itself.
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { createLoader } = require('./load-typescript.cjs');
const connections = new Map(), plain = row => row ? { ...row } : null;
const load = createLoader({ 'expo-sqlite': { openDatabaseAsync: async name => {
  const db = new DatabaseSync(':memory:'); connections.set(name, db);
  return {
    closeAsync: async () => {}, execAsync: async sql => db.exec(sql), runAsync: async (sql, ...args) => db.prepare(sql).run(...args),
    getAllAsync: async (sql, ...args) => db.prepare(sql).all(...args).map(plain), getFirstAsync: async (sql, ...args) => plain(db.prepare(sql).get(...args)),
    withTransactionAsync: async work => { db.exec('BEGIN'); try { await work(); db.exec('COMMIT'); } catch (error) { db.exec('ROLLBACK'); throw error; } },
  };
} } });
const lib = load('src/lib/bills.ts'), store = load('src/storage/bills.ts');
const { saveTransaction, deleteTransaction } = load('src/storage/transactions.ts'), { setOpening } = load('src/storage/wallets.ts');

// Dates: a short month uses its last day, and the next month goes back.
assert.deepEqual(['2026-12', '2027-01', '2027-02', '2028-02', '2027-04'].map(month => lib.dueDate(31, month)), ['2026-12-31', '2027-01-31', '2027-02-28', '2028-02-29', '2027-04-30']);
assert.equal(lib.nextDatesText(31, '2026-12-22'), 'Next: Dec 31, Jan 31, Feb 28. A short month uses its last day.');
assert.equal(lib.nextDatesText(5, '2026-12-22'), 'Next: Jan 5, Feb 5, Mar 5.'); assert.equal(lib.nextDatesText(22, '2026-12-22'), 'Next: Dec 22, Jan 22, Feb 22.');

const today = '2026-12-22', plan = { cadence: 'semimonthly', anchorDate: '2026-12-15', lowPerDayCentavos: 0, showLowFirst: true };
const bill = (id, name, pesos, dueDay, more = {}) => ({ id, name, amountCentavos: pesos * 100, category: 'Bills', walletId: null, dueDay, remind: true, startMonth: '2026-12', createdOn: '2026-12-01', endedOn: null, ...more });
const bills = [bill('net', 'Internet', 1250, 23), bill('water', 'Water', 330, 28), bill('rent', 'Rent', 5000, 31), bill('gym', 'Gym', 800, 10), bill('gone', 'Old', 1, 25, { endedOn: '2026-12-20' })];
const spent = (id, date, pesos, category = 'Bills') => ({ id, type: 'expense', amountCentavos: pesos * 100, category, date, walletId: 'wallet-cash', paymentMethod: 'Cash' });
const month = (billId, more) => ({ billId, month: '2026-12', movedTo: null, status: null, transactionId: null, ...more });
const paid = month('gym', { status: 'paid', transactionId: 'g' }), records = [spent('g', '2026-12-10', 800)];
const names = rows => rows.map(row => row.bill.name);

// Overview's one line: only what is late or close, and a bill without a reminder only when it is late.
const remind = (list, day, more = {}) => lib.billReminder(lib.billsView({ bills: list, months: [], ...more }, [], plan, day), day);
assert.equal(remind([bill('rent', 'Rent', 5000, 31)], today), null, 'Nine days away: nothing');
assert.deepEqual([remind([bills[0]], today).title, remind([bills[0]], today).late], ['Internet is due tomorrow', false]);
assert.equal(remind([bills[0]], '2026-12-23').title, 'Internet is due today');
assert.equal(remind([bills[0]], '2026-12-20').title, 'Internet is due Wed, Dec 23', 'Three days before'); assert.equal(remind([bills[0]], '2026-12-19'), null, 'Four days before');
assert.deepEqual([remind([bills[0]], '2026-12-26').title, remind([bills[0]], '2026-12-26').late], ['Internet was due Wed, Dec 23', true]);
const quiet = { ...bills[0], remind: false }; assert.equal(remind([quiet], today), null); assert.equal(remind([quiet], '2026-12-24').title, 'Internet was due Wed, Dec 23');
const close = [bills[0], bill('tv', 'TV', 300, 24)];
assert.deepEqual([remind(close, today).title, remind(close, today).centavos], ['2 bills due soon', 155000]);
assert.equal(remind(close, '2026-12-24').title, '2 bills to pay, 1 overdue'); assert.equal(remind(close, '2026-12-25').title, '2 bills are overdue');
assert.equal(remind([bills[0]], today, { months: [month('net', { status: 'skipped' })] }), null, 'A skipped bill needs nothing');

const boundary = { bills: [bill('max', 'Max', 0, 31, { amountCentavos: Number.MAX_SAFE_INTEGER }), bill('extra', 'Extra', 0, 27, { amountCentavos: 150056 })], months: [] };
const combined = lib.billsView(boundary, [], null, today).beforeCentavos;
assert.equal(combined, 9007199254891047n, 'An odd total above the safe range keeps the final centavo');
assert.equal(load('src/lib/money.ts').shortPesos(combined), '₱90,071,992,548,910.47');
const lastMonth = { bills: [bills[0]], months: [] };
assert.deepEqual(lib.billsIn(lastMonth, [], '9999-11', '9999-12').map(row => row.month), ['9999-11', '9999-12']);
const lastDue = saved => lib.billsInWindow(saved, []).centavosOn('9999-12-01', '9999-12-01', '9999-12-31');
assert.equal(lastDue(lastMonth), 125000);
assert.equal(lastDue({ ...lastMonth, months: [month('net', { month: '9999-12', status: 'skipped' })] }), 0);

let view = lib.billsView({ bills, months: [paid] }, records, plan, today);
assert.equal(view.sahod, '2026-12-31'); assert.deepEqual(names(view.before), ['Internet', 'Water'], 'One due on payday itself is paid with that sahod'); assert.equal(view.beforeCentavos, 158000);
assert.deepEqual(names(view.upcoming), ['Internet', 'Water', 'Rent']); assert.deepEqual(names(view.done), ['Gym']); assert.equal(view.count, 4); assert.deepEqual(view.overdue, []);
assert.deepEqual(names(lib.billsView({ bills, months: [paid] }, [], plan, today).overdue), ['Gym'], 'A deleted expense makes the bill due again');
view = lib.billsView({ bills, months: [paid] }, records, null, today);
assert.equal(view.sahod, null); assert.equal(view.until, '2026-12-31'); assert.deepEqual(names(view.before), ['Internet', 'Water', 'Rent'], 'Without a payday: the rest of the month');
view = lib.billsView({ bills, months: [paid, month('net', { status: 'skipped' }), month('water', { movedTo: '2027-01-02' })] }, records, plan, today);
assert.deepEqual(names(view.before), []); assert.deepEqual(names(view.upcoming), ['Rent', 'Water']); assert.deepEqual(names(view.done), ['Internet', 'Gym']);
// Over the end of a month: the unpaid one stays, and the next one shows too.
view = lib.billsView({ bills: [bills[0]], months: [] }, [], plan, '2027-01-20');
assert.deepEqual(view.upcoming.map(row => row.dueDate), ['2026-12-23', '2027-01-23']); assert.equal(view.overdue.length, 1);

const [first] = lib.billsView({ bills, months: [] }, [], plan, today).before.filter(row => row.bill.id === 'net');
assert.equal(lib.dueLine(first, today), 'Due tomorrow · every month on the 23rd');
assert.deepEqual(['2026-12-22', '2026-12-23', '2026-12-28', '2026-12-21'].map(date => lib.dueText(date, today)), ['Today', 'Tomorrow', 'Mon, Dec 28', 'Was due Mon, Dec 21']);
const moves = lib.moveDates(first, plan, today); assert.equal(moves.length, 4); assert.deepEqual([...moves].sort(), moves); assert(moves.includes('2026-12-31'), 'Payday is one of them'); assert(moves.every(date => date > first.dueDate));
assert.equal(lib.nextBillDate(first.bill, '2026-12'), '2027-01-23');
const choices = lib.linkChoices(first, [paid], [...records, spent('a', '2026-12-20', 90, 'Food'), spent('b', '2026-12-02', 1250, 'Food'), spent('c', '2026-12-05', 400), { ...spent('d', '2026-12-21', 1250), type: 'income' }, spent('e', '2027-01-01', 1250)], today);
assert.deepEqual(choices.map(row => row.id), ['b', 'c', 'a'], 'The same amount first; not the income, the future or one that paid a bill');

(async () => {
  const name = 'bills', day = '2026-12-22', add = more => store.addBill({ id: 'net', name: ' Internet ', amountCentavos: 125000, category: 'Bills', walletId: 'wallet-cash', dueDay: 23, remind: true, ...more }, name, day);
  await setOpening('wallet-cash', 1000000, name);
  let saved = await add();
  assert.deepEqual(saved.bills, [{ id: 'net', name: 'Internet', amountCentavos: 125000, category: 'Bills', walletId: 'wallet-cash', dueDay: 23, remind: true, startMonth: '2026-12', createdOn: day, endedOn: null }]);
  saved = await add({ id: 'early', dueDay: 5 }); assert.equal(saved.bills[1].startMonth, '2027-01', 'A day that has passed starts next month');
  const due = lib.billsView(saved, [], null, day);
  assert.deepEqual(due.upcoming.map(row => row.key), ['net/2026-12', 'early/2027-01']);
  assert.deepEqual(due.overview.map(row => row.bill.id), ['net']);
  assert.equal(due.beforeCentavos, 125000);
  const payday = lib.billsView(saved, [], { ...plan, cadence: 'once', anchorDate: '2027-01-10' }, day);
  assert.equal(payday.upcoming.filter(row => row.bill.id === 'early').length, 1);
  assert.equal(payday.beforeCentavos, 250000);
  const changed = await store.updateBill({ ...saved.bills[1], dueDay: 28 }, name, day);
  assert.equal(changed.bills[1].startMonth, '2026-12', 'Moving the first due date back into this month matches the date preview');
  saved = await store.updateBill({ ...changed.bills[1], dueDay: 5 }, name, day);
  assert.equal(saved.bills[1].startMonth, '2027-01');
  for (const bad of [{ name: ' ' }, { name: 'x'.repeat(41) }, { amountCentavos: 0 }, { dueDay: 0 }, { dueDay: 32 }, { dueDay: 1.5 }, { category: '' }, { remind: 1 }, { id: '' }]) await assert.rejects(add({ id: 'bad', ...bad }), undefined, JSON.stringify(bad));
  assert.equal((await store.getBills(name)).bills.length, 2);

  // Paid with a new expense: both are saved together, or neither.
  const key = { billId: 'net', month: '2026-12' }, record = { ...spent('t1', '2026-12-22', 1250), note: '' };
  await saveTransaction(record, name, key);
  saved = await store.getBills(name); assert.deepEqual(saved.months, [{ ...key, movedTo: null, status: 'paid', transactionId: 't1' }]);
  await assert.rejects(saveTransaction({ ...record, id: 't2' }, name, key), /already paid/);
  assert.equal(connections.get(name).prepare('SELECT COUNT(*) AS n FROM transactions').get().n, 1, 'The second expense was not saved');
  await assert.rejects(store.linkBill({ billId: 'early', month: '2027-01' }, 't1', name), /already paid another bill/);
  await deleteTransaction('t1', name);
  await saveTransaction({ ...record, id: 't3' }, name, key); assert.equal((await store.getBills(name)).months[0].transactionId, 't3', 'Can be paid again after its expense was deleted');

  // Link, skip and move, each with its Undo.
  const next = { billId: 'net', month: '2027-01' };
  await store.moveBill(next, '2027-01-28', name); const moved = (await store.getBills(name)).months.find(row => row.month === next.month); assert.equal(moved.movedTo, '2027-01-28');
  await store.skipBill(next, name); await assert.rejects(store.linkBill(next, 'nothing', name), /no longer exists/);
  saved = await store.restoreBillMonth(next, moved, name); assert.deepEqual(saved.months.find(row => row.month === next.month), moved, 'Undo of skip keeps the moved date');
  saved = await store.restoreBillMonth(next, null, name); assert(!saved.months.some(row => row.month === next.month));
  await saveTransaction({ ...record, id: 't4', date: '2027-01-02' }, name); saved = await store.linkBill(next, 't4', name); assert.equal(saved.months.at(-1).status, 'linked');

  // Edit and delete keep the past.
  saved = await store.updateBill({ id: 'net', name: 'Fiber', amountCentavos: 150000, category: 'Bills', walletId: null, dueDay: 3, remind: false }, name, day);
  assert.deepEqual([saved.bills[0].name, saved.bills[0].startMonth, saved.bills[0].createdOn], ['Fiber', '2027-01', day], 'A new day that has passed does not make the bill late');
  saved = await store.deleteBill('net', name, day); assert.equal(saved.bills[0].endedOn, day); assert.equal(saved.months.length, 2);
  await assert.rejects(store.skipBill(next, name), /no longer exists/); await assert.rejects(store.deleteBill('net', name, day), /no longer exists/);
  assert.equal(connections.get(name).prepare("SELECT COUNT(*) AS n FROM transactions").get().n, 2, 'Its expenses stay');

  // Low amounts: one for each wallet, and 0 is allowed.
  assert.deepEqual(await store.saveLowAmount({ walletId: 'wallet-cash', amountCentavos: 250000, warn: true }, name), [{ walletId: 'wallet-cash', amountCentavos: 250000, warn: true }]);
  assert.deepEqual(await store.saveLowAmount({ walletId: 'wallet-cash', amountCentavos: 0, warn: false }, name), [{ walletId: 'wallet-cash', amountCentavos: 0, warn: false }]);
  await assert.rejects(store.saveLowAmount({ walletId: 'gone', amountCentavos: 1, warn: true }, name), /not found/); await assert.rejects(store.saveLowAmount({ walletId: 'wallet-cash', amountCentavos: -1, warn: true }, name));
  console.log('Bills passed: due dates, before sahod, moved, skipped and linked months, saving with an expense, Undo, edit, delete and low amounts.');
})().catch(error => { console.error(error); process.exitCode = 1; });
