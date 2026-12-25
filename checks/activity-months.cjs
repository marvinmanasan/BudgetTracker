// The Activity calendar and the comparison of two months: which days count, and what each day shows.
const assert = require('node:assert/strict');
const { createLoader } = require('./load-typescript.cjs');
const load = createLoader();
const { calendarWeeks, lastMonth, openingDay, smallAmount } = load('src/lib/month-calendar.ts');
const { comparableMonths, compareMonths } = load('src/lib/month-compare.ts');
const { activitySections } = load('src/lib/activity.ts');

let id = 0;
const record = (date, category, pesos, type = 'expense') => ({ id: `t${++id}`, type, amountCentavos: Math.round(pesos * 100), category, date, paymentMethod: 'Cash', walletId: 'w' });
const ledger = transactions => ({ wallets: [{ id: 'w', name: 'Cash', included: true, hidden: false }], transactions, transfers: [], changes: [] });
const data = ledger([
  record('2026-12-01', 'Salary', 14750, 'income'), record('2026-12-01', 'Food', 95), record('2026-12-21', 'Bills', 1299), record('2026-12-21', 'Food', 268), record('2026-12-24', 'Food', 10),
  record('2026-11-05', 'Food', 500), record('2026-11-23', 'Food', 999), record('2026-11-10', 'Shopping', 300), record('2026-11-15', 'Salary', 14750, 'income'),
]);
const today = '2026-12-22';

// Calendar.
const sections = activitySections(data), weeks = calendarWeeks(sections, '2026-12', today), days = weeks.flat();
assert(weeks.every(week => week.length === 7), 'Every week has seven places');
assert.deepEqual(days.slice(0, 2).map(day => day?.date ?? null), [null, '2026-12-01'], 'December 2026 starts on a Tuesday');
assert.equal(days.filter(Boolean).length, 31);
const on = date => days.find(day => day?.date === date);
assert.deepEqual(on('2026-12-21'), { date: '2026-12-21', spentCentavos: 156700, incomeCentavos: 0, empty: false });
assert.equal(on('2026-12-01').incomeCentavos, 1475000);
assert.equal(on('2026-12-22').empty, false, 'Today can be opened without a record');
assert.equal(on('2026-12-23').empty, true); assert.equal(on('2026-12-24').empty, false, 'A record dated later stays in reach');
assert.equal(calendarWeeks([], '2026-02', today).flat().filter(Boolean).length, 28);
assert.equal(calendarWeeks([], '2028-02', today).flat().filter(Boolean).length, 29);
assert.equal(openingDay(sections, '2026-12', today), today); assert.equal(openingDay(sections, '2026-11', today), '2026-11-23'); assert.equal(openingDay(sections, '2026-09', today), '2026-09-01');
assert.equal(lastMonth(sections, today), '2026-12'); assert.equal(lastMonth([{ date: '2027-01-02', data: [] }], today), '2027-01');
assert.deepEqual([26, 145.5, 999.4, 999.6, 1149, 1500, 14750, 99940, 99960, 999600, 1200000, 0.5].map(pesos => smallAmount(Math.round(pesos * 100))), ['26', '146', '999', '1k', '1.1k', '1.5k', '14.8k', '99.9k', '100k', '1M', '1.2M', '0.50']);

// Comparison: the same days of both months.
assert.deepEqual(comparableMonths(today), ['2026-11', '2026-10']); assert.deepEqual(comparableMonths('2027-01-05'), ['2026-12', '2026-11']);
const november = compareMonths(data, today, '2026-11');
assert.equal(november.days, 'Days 1–22 of both months, so it is a fair match.');
assert.deepEqual(november.now, { incomeCentavos: 1475000, spentCentavos: 166200 }, 'A record dated after today waits');
assert.deepEqual(november.then, { incomeCentavos: 1475000, spentCentavos: 80000 }, 'November 23 is not counted yet');
assert.deepEqual(november.categories, [{ category: 'Bills', nowCentavos: 129900, thenCentavos: 0 }, { category: 'Food', nowCentavos: 36300, thenCentavos: 50000 }, { category: 'Shopping', nowCentavos: 0, thenCentavos: 30000 }].sort((a, b) => Math.max(b.nowCentavos, b.thenCentavos) - Math.max(a.nowCentavos, a.thenCentavos)));
assert.equal(compareMonths(data, today, '2026-10').then, null, 'A month without records is not called cheaper');
const late = compareMonths(data, '2026-12-31', '2026-11');
assert.equal(late.days, 'Days 1–31 of December and all of November.'); assert.equal(late.then.spentCentavos, 179900);
assert.equal(compareMonths(data, '2026-12-01', '2026-11').days, 'Day 1 of both months, so it is a fair match.');
console.log('Activity months passed: calendar weeks, days in reach, small amounts, equal days, shorter months and empty months.');
