// The thread: what each day shows, across month ends, a year change, leap days and midnight.
// Today is always passed in, so no result depends on when this runs.
const assert = require('node:assert/strict');
const { createLoader } = require('./load-typescript.cjs');
const { threadIndex, dayState, lastSevenDays, monthThread, threadStreaks, noSpendAction } = createLoader()('src/lib/thread.ts');

const entry = (date, type = 'expense') => ({ id: `${type}-${date}`, type, amountCentavos: 1300, category: 'Food', date, paymentMethod: 'Cash', walletId: 'w' });
const star = date => ({ date, createdAt: `${date}T08:00:00.000Z` });
const ledger = (transactions = [], more = {}) => ({ wallets: [], transactions, transfers: [], changes: [], ...more });
const index = (dates = [], stars = [], savings = []) => threadIndex(ledger(dates.map(date => entry(date))), savings.map(date => ({ date })), stars.map(star));
const states = days => days.map(day => day.state).join(' ');

// What sews a day: an expense, income, transfer or savings record. Balances are not things the user did that day.
const kinds = threadIndex(ledger([entry('2026-12-01'), entry('2026-12-02', 'income')], {
  transfers: [{ id: 't', fromWalletId: 'a', toWalletId: 'b', amountCentavos: 100, date: '2026-12-03', note: '' }],
  changes: ['opening', 'adjustment'].map((kind, i) => ({ id: kind, walletId: 'a', kind, deltaCentavos: 100, date: i ? '2026-12-05' : '2026-11-20', reason: '', targetCentavos: null })),
}), [{ date: '2026-12-04' }], [star('2026-12-06')]);
assert.equal(kinds.firstDay, '2026-12-01', 'A starting balance does not start the thread');
assert.deepEqual(['2026-11-20', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09'].map(date => dayState(kinds, date, '2026-12-08')),
  ['blank', 'blank', 'sewn', 'sewn', 'sewn', 'sewn', 'loose', 'star', 'loose', 'open', 'blank']);

// No records: only today is open, and it can be marked. Records dated in the future do not show yet.
const empty = index();
assert.equal(states(lastSevenDays(empty, '2026-12-08')), 'blank blank blank blank blank blank open');
assert.deepEqual(threadStreaks(empty, '2026-12-08'), { current: 0, longest: 0 });
assert.equal(empty.firstDay, null);
assert.equal(noSpendAction(empty, '2026-12-08', '2026-12-08'), 'mark');
assert.equal(noSpendAction(empty, '2026-12-07', '2026-12-08'), null, 'No day before the first record');
const future = index(['2026-12-20', '2026-12-21'], ['2026-12-22']);
assert.equal(states(lastSevenDays(future, '2026-12-08')), 'blank blank blank blank blank blank open');
assert.deepEqual(threadStreaks(future, '2026-12-08'), { current: 0, longest: 0 });
assert.equal(monthThread(future, '2026-12', '2026-12-08').sewn, 0);
assert.equal(monthThread(future, '2026-12', '2026-12-08').stars, 0);

// A star gives way to an expense and comes back when the expense goes. Income leaves it a star.
const day = '2026-12-10', records = [entry('2026-12-01'), entry(day)];
const read = (transactions, savings = []) => dayState(threadIndex(ledger(transactions), savings, [star(day)]), day, '2026-12-12');
assert.equal(read(records), 'sewn');
assert.equal(read(records.slice(0, 1)), 'star');
assert.equal(read([records[0], entry(day, 'income')], [{ date: day }]), 'star');

// Marking: today, a loose day and a day with only income; never the future or a day with an expense.
const mixed = threadIndex(ledger([entry('2026-12-01'), entry('2026-12-02', 'income'), entry('2026-12-08')]), [], [star('2026-12-03'), star('2026-12-08'), star('2026-12-20')]);
assert.deepEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-08', '2026-12-09', '2026-12-20'].map(date => noSpendAction(mixed, date, '2026-12-08')),
  [null, null, 'mark', 'unmark', 'mark', null, null, null]);

// Midnight: the same index, only today moves on. An unsewn yesterday becomes loose.
const night = index(['2026-12-30', '2026-12-31']);
assert.equal(states(lastSevenDays(night, '2026-12-31')), 'blank blank blank blank blank sewn sewn');
assert.equal(states(lastSevenDays(night, '2027-01-01')), 'blank blank blank blank sewn sewn open');
assert.equal(states(lastSevenDays(night, '2027-01-02')), 'blank blank blank sewn sewn loose open');
assert.deepEqual(lastSevenDays(night, '2027-01-02').map(item => item.date), ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);

// Streaks: today not recorded yet does not break it, and one missed day in any seven is free. The year change is just a day.
assert.deepEqual(threadStreaks(night, '2026-12-31'), { current: 2, longest: 2 });
assert.deepEqual(threadStreaks(night, '2027-01-01'), { current: 2, longest: 2 });
assert.deepEqual(threadStreaks(night, '2027-01-02'), { current: 2, longest: 2 }, 'One missed day is free');
assert.deepEqual(threadStreaks(night, '2027-01-03'), { current: 0, longest: 2 }, 'Two are not');
assert.deepEqual(threadStreaks(night, '2026-12-30'), { current: 1, longest: 1 }, 'A day after today does not count yet');
const across = index(['2026-12-31', '2026-12-30', '2027-01-02', '2027-01-02', '2027-01-05'], ['2027-01-01']);
assert.deepEqual(threadStreaks(across, '2027-01-05'), { current: 1, longest: 4 }, 'A star keeps the streak');
assert.deepEqual(threadStreaks(index(['2028-02-28', '2028-02-29', '2028-03-01']), '2028-03-01'), { current: 3, longest: 3 });
assert.deepEqual(threadStreaks(index(['2027-02-28', '2027-03-01']), '2027-03-01'), { current: 2, longest: 2 });
assert.deepEqual(threadStreaks(index(['0001-01-01']), '0001-01-01'), { current: 1, longest: 1 }, 'The first supported day ends');

// Month grid, weeks starting on Monday like the spending week.
const february = monthThread(index(['2028-02-01', '2028-02-29'], ['2028-02-10']), '2028-02', '2028-02-29');
assert.equal(february.offset, 1, 'February 1, 2028 is a Tuesday'); assert.equal(february.days.length, 29);
assert.equal(february.days[28].date, '2028-02-29'); assert.equal(february.days[28].state, 'sewn');
assert.equal(february.sewn, 3, 'A star is a sewn day'); assert.equal(february.stars, 1);
assert.equal(monthThread(empty, '2027-02', '2027-02-10').days.length, 28);
assert.equal(monthThread(empty, '2027-02', '2027-02-10').offset, 0);
assert.equal(monthThread(empty, '2026-11', '2026-12-10').offset, 6, 'November 1, 2026 is a Sunday');
assert.equal(states(monthThread(night, '2027-01', '2027-01-02').days.slice(0, 4)), 'loose open blank blank');
assert.equal(monthThread(night, '2026-12', '2027-01-02').sewn, 2, 'An earlier month keeps its days');
assert.throws(() => monthThread(night, '2026-13', '2027-01-02'), /real calendar date/);

// One free miss in any seven days: a second one within seven days starts again after the first, and filling one in repairs it.
const dec = (...days) => days.map(n => `2026-12-${String(n).padStart(2, '0')}`), span = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const streak = (days, today) => threadStreaks(index(dec(...days)), `2026-12-${String(today).padStart(2, '0')}`);
assert.deepEqual(streak([...span(1, 5), ...span(7, 10)], 10), { current: 9, longest: 9 }, 'The missed day itself is not counted');
assert.deepEqual(streak([...span(1, 3), ...span(5, 8), ...span(10, 12)], 12), { current: 7, longest: 7 }, 'Missed on 4 and 9: only five days apart');
assert.deepEqual(streak([...span(1, 3), ...span(5, 12)], 12), { current: 11, longest: 11 }, 'Filled in');
assert.deepEqual(streak([...span(1, 3), ...span(5, 10), ...span(12, 13)], 13), { current: 11, longest: 11 }, 'Missed on 4 and 11: seven days apart');
assert.deepEqual(streak([...span(1, 3), ...span(6, 8)], 8), { current: 3, longest: 3 }, 'Two missed days in a row end it');
assert.deepEqual(streak([...span(1, 3), ...span(5, 8)], 10), { current: 4, longest: 7 }, 'Yesterday is the second miss');

// Stars. A ₱3,100 limit for December is ₱100 a day, and the same all month. A bill is set aside first.
const month = [{ month: '2026-12', limitCentavos: 310000 }], cost = (id, day, pesos) => ({ ...entry(`2026-12-${day}`), id, amountCentavos: pesos * 100 });
const budgeted = (transactions, more = {}, stars = []) => threadIndex(ledger(transactions), [], stars.map(star), { rules: [], periods: [], monthlyLimits: month, bills: { bills: [], months: [] }, ...more });
const spends = [cost('a', '01', 100), cost('b', '02', 60), cost('c', '02', 41), cost('d', '03', 900), cost('e', '04', 20)], within = budgeted(spends);
assert.deepEqual(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'].map(date => dayState(within, date, '2026-12-04')), ['star', 'sewn', 'sewn', 'sewn'], 'Today gets its star when it is over');
assert.equal(dayState(within, '2026-12-04', '2026-12-05'), 'star'); assert.equal(within.leftOn('2026-12-04'), 8000); assert.equal(within.leftOn('2026-12-03'), -80000);
assert.equal(dayState(budgeted(spends, { monthlyLimits: [] }), '2026-12-01', '2026-12-05'), 'sewn', 'Without a limit there is no amount to stay within');
assert.equal(dayState(budgeted([entry('2026-12-01', 'income')]), '2026-12-01', '2026-12-05'), 'sewn', 'A day without an expense needs "Spent nothing"');
assert.equal(dayState(budgeted([], {}, ['2026-12-01']), '2026-12-01', '2026-12-01'), 'star');
const bill = { id: 'net', name: 'Internet', amountCentavos: 155000, category: 'Bills', walletId: null, dueDay: 23, remind: true, startMonth: '2026-12', createdOn: '2026-12-02', endedOn: null };
const planned = months => ({ bills: { bills: [bill], months } });
assert.equal(budgeted([], planned([])).leftOn('2026-12-01'), 10000, 'A bill added later leaves earlier days as they were');
assert.equal(budgeted([], planned([])).leftOn('2026-12-02'), 5000);
assert.equal(budgeted([], planned([{ billId: 'net', month: '2026-12', movedTo: null, status: 'skipped', transactionId: null }])).leftOn('2026-12-02'), 10000);
const paidBill = budgeted([cost('net-paid', '23', 1550), cost('f', '23', 50)], planned([{ billId: 'net', month: '2026-12', movedTo: null, status: 'paid', transactionId: 'net-paid' }]));
assert.equal(paidBill.leftOn('2026-12-23'), 0, 'Paying a listed bill does not use up the day'); assert.equal(dayState(paidBill, '2026-12-23', '2026-12-24'), 'star');
// Read in both directions across creation, deletion and a change of month.
const ended = budgeted([], { monthlyLimits: [...month, { month: '2027-01', limitCentavos: 310000 }],
  bills: { bills: [{ ...bill, endedOn: '2026-12-28' }, { ...bill, id: 'water', amountCentavos: 31000, createdOn: '2026-12-15' }],
    months: [{ billId: 'water', month: '2027-01', status: 'skipped' }] } });
assert.deepEqual(['2026-12-20', '2026-12-27', '2026-12-28', '2026-12-31', '2027-01-01', '2026-12-31',
  '2026-12-15', '2026-12-14', '2026-12-02', '2026-12-01', '2026-12-02'].map(ended.leftOn),
  [4000, 4000, 9000, 9000, 10000, 9000, 4000, 5000, 5000, 10000, 5000]);
const weekly = budgeted([cost('w', '08', 100)], { rules: [{ id: 'r', cadence: 'Weekly', startDate: '2026-12-07', endDate: null, limitCentavos: 70000, allocations: '[]' }] });
assert.equal(weekly.leftOn('2026-12-09'), 10000, 'A weekly limit is shared over its seven days');

const source = ledger([entry('2026-12-01')]), before = JSON.stringify(source);
threadIndex(source, [], [star('2026-12-01')]); assert.equal(JSON.stringify(source), before, 'Records are never changed');
console.log('Thread checks passed: day states, stars, month ends, leap days, year change, midnight, streaks and no-spend rules.');
