// Until sahod: the next payday for every schedule, and an amount per day that never promises more than there is.
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { createLoader } = require('./load-typescript.cjs');
const { DEFAULT_LOW_PER_DAY_CENTAVOS, amountPerDay, nextPayday, perDayText, sahodCount, sobres, untilSahod } = createLoader()('src/lib/payday.ts');

const plan = (cadence, anchorDate, more = {}) => ({ cadence, anchorDate, lowPerDayCentavos: 15000, showLowFirst: true, ...more });
const next = (cadence, anchor, from) => nextPayday(plan(cadence, anchor), from);

// Weekly and every two weeks, from a known date before or after today, over a year change and February 29.
assert.equal(next('weekly', '2026-12-04', '2026-12-24'), '2026-12-25');
assert.equal(next('weekly', '2026-12-04', '2026-12-25'), '2026-12-25', 'A payday counts on its own day');
assert.equal(next('weekly', '2026-12-04', '2026-12-26'), '2027-01-01');
assert.equal(next('weekly', '2027-03-05', '2026-12-24'), '2026-12-25', 'A known date in the future works backward too');
assert.equal(next('biweekly', '2026-12-11', '2026-12-24'), '2026-12-25');
assert.equal(next('biweekly', '2026-12-04', '2026-12-24'), '2027-01-01');
assert.equal(next('biweekly', '2028-02-18', '2028-02-19'), '2028-03-03', 'Two weeks over February 29');
assert.equal(next('biweekly', '2027-02-18', '2027-02-19'), '2027-03-04');
// 15th and last day.
for (const [from, to] of [['2026-12-15', '2026-12-15'], ['2026-12-16', '2026-12-31'], ['2026-12-31', '2026-12-31'], ['2027-01-01', '2027-01-15'], ['2027-02-16', '2027-02-28'], ['2028-02-16', '2028-02-29'], ['2028-02-29', '2028-02-29'], ['2027-04-30', '2027-04-30']]) {
  assert.equal(next('semimonthly', '2026-12-15', from), to, `15th and end from ${from}`);
}
// Monthly: the 30th and 31st become the last day of a shorter month, and come back after it.
for (const [anchor, from, to] of [
  ['2026-12-31', '2027-01-01', '2027-01-31'], ['2026-12-31', '2027-02-01', '2027-02-28'], ['2026-12-31', '2028-02-01', '2028-02-29'],
  ['2026-12-31', '2027-03-01', '2027-03-31'], ['2026-12-31', '2027-04-01', '2027-04-30'], ['2026-11-30', '2027-02-10', '2027-02-28'],
  ['2026-11-30', '2027-03-31', '2027-04-30'], ['2026-11-30', '2026-12-31', '2027-01-30'], ['2028-02-29', '2027-02-01', '2027-02-28'],
  ['2026-11-05', '2026-12-05', '2026-12-05'], ['2026-11-05', '2026-12-06', '2027-01-05'],
]) assert.equal(next('monthly', anchor, from), to, `Monthly on ${anchor} from ${from}`);
assert.equal(next('once', '2026-12-30', '2026-12-24'), '2026-12-30');
assert.equal(next('once', '2026-12-30', '2026-12-30'), '2026-12-30');
assert.equal(next('once', '2026-12-30', '2026-12-31'), null, 'A past one-time date has no next payday');
assert.throws(() => next('monthly', '2027-02-30', '2027-02-01'), /real calendar date/);
assert.throws(() => next('monthly', '2027-02-01', 'today'), /YYYY-MM-DD/);
assert.throws(() => next('yearly', '2027-02-01', '2027-02-01'), /how often/);

// The count: today up to the day before payday; on payday it moves to the next one.
assert.deepEqual(sahodCount(plan('monthly', '2026-12-31'), '2026-12-22'), { state: 'counting', payday: '2026-12-31', days: 9 });
assert.deepEqual(sahodCount(plan('monthly', '2026-12-31'), '2026-12-30'), { state: 'counting', payday: '2026-12-31', days: 1 });
assert.deepEqual(sahodCount(plan('monthly', '2026-12-31'), '2026-12-31'), { state: 'today', payday: '2027-01-31', days: 31 });
assert.deepEqual(sahodCount(plan('semimonthly', '2026-12-15'), '2028-02-15'), { state: 'today', payday: '2028-02-29', days: 14 });
assert.deepEqual(sahodCount(plan('semimonthly', '2026-12-15'), '2027-02-28'), { state: 'today', payday: '2027-03-15', days: 15 });
assert.deepEqual(sahodCount(plan('once', '2026-12-31'), '2026-12-31'), { state: 'today', payday: null, days: null });
assert.deepEqual(sahodCount(plan('once', '2026-12-31'), '2027-01-01'), { state: 'past', payday: null, days: null });
assert.deepEqual(sahodCount(plan('weekly', '2026-12-31'), '9999-12-31').days, null, 'The last supported day has no next payday');

// The amount per day.
const limit = (leftCentavos, endDate, startDate = '2026-12-01') => ({ startDate, endDate, leftCentavos });
const each = (totalCentavos, days, inUse = null, today = '2026-12-22') => amountPerDay({ today, days, totalCentavos, limit: inUse });
assert.deepEqual(each(122550, 9), { perDayCentavos: 13616, source: 'total', overLimitCentavos: 0 });
assert.equal(perDayText(13616), '₱136 a day', 'The example in the plan');
assert.deepEqual(each(1000000, 9, limit(122550, '2026-12-30')), { perDayCentavos: 13616, source: 'limit', overLimitCentavos: 0 });
assert.equal(each(1000000, 24, limit(100000, '2026-12-31')).perDayCentavos, 10000, 'The limit is shared over 10 days to its end, not 24');
assert.equal(each(1000000, 2, limit(100000, '2026-12-31')).perDayCentavos, 10000, 'A payday does not renew the limit, so it still covers 10 days');
assert.equal(each(1000000, 9, limit(20000, '2026-12-22', '2026-12-22')).perDayCentavos, 20000, 'A daily limit covers today only');
assert.deepEqual(each(90000, 9, limit(500000, '2026-12-31')), { perDayCentavos: 10000, source: 'total', overLimitCentavos: 0 });
assert.deepEqual(each(1000000, 9, limit(-25050, '2026-12-31')), { perDayCentavos: 0, source: 'limit', overLimitCentavos: 25050 });
assert.deepEqual(each(1000000, 9, limit(0, '2026-12-31')), { perDayCentavos: 0, source: 'limit', overLimitCentavos: 0 });
for (const total of [0, -1, -500000]) assert.deepEqual(each(total, 9), { perDayCentavos: 0, source: 'total', overLimitCentavos: 0 });
assert.equal(each(Number.MAX_SAFE_INTEGER, 7).perDayCentavos, Number(BigInt(Number.MAX_SAFE_INTEGER) / 7n));
for (let total = 0; total < 200000; total += 77) for (const days of [1, 3, 9, 14, 31]) {
  const { perDayCentavos } = each(total, days);
  assert(perDayCentavos * days <= total && total - perDayCentavos * days < days, 'Rounds down by less than a centavo a day');
}
assert.deepEqual([13699, 100, 99, 5, 0, 123456789].map(perDayText), ['₱136 a day', '₱1 a day', '₱0.99 a day', '₱0.05 a day', '₱0 a day', '₱1,234,567 a day']);
assert.deepEqual([1, 14, 15, 31, 0].map(sobres), [{ drawn: 1, more: 0 }, { drawn: 14, more: 0 }, { drawn: 14, more: 1 }, { drawn: 14, more: 17 }, { drawn: 0, more: 0 }]);

// The whole card, from records and limits.
const expense = (id, amountCentavos, date, type = 'expense') => ({ id, type, amountCentavos, category: 'Food', date, paymentMethod: 'Cash', walletId: 'w' });
const ledger = transactions => ({ wallets: [], transactions, transfers: [], changes: [] });
const rule = (cadence, limitCentavos, startDate = '2026-01-01', endDate = null) => ({ id: cadence, cadence, startDate, endDate, limitCentavos, allocations: '[]' });
const card = (more = {}) => untilSahod({ plan: plan('monthly', '2026-12-31'), today: '2026-12-22', totalCentavos: 122550, data: ledger([]), rules: [], periods: [], monthlyCentavos: null, ...more });
// A limit set for the month alone counts like a repeating one, and a repeating one comes first.
const own = { today: '2026-12-22', totalCentavos: 10000000, data: ledger([expense('e', 15000, '2026-12-05')]), monthlyCentavos: 115000 };
assert.deepEqual([card(own).perDayCentavos, card(own).source], [10000, 'limit']);
assert.equal(card({ ...own, rules: [rule('Monthly', 215000)] }).perDayCentavos, 20000);
assert.equal(card({ ...own, monthlyCentavos: 5000 }).overLimitCentavos, 10000);
assert.equal(card({ ...own, today: '2026-12-31', plan: plan('monthly', '2027-01-15') }).whatIf[3].perDayCentavos, 3709, 'It carries over to January, untouched by December');

let view = card();
assert.deepEqual([view.state, view.days, view.perDayCentavos, view.countText, view.perDayText, view.overText], ['counting', 9, 13616, '9 days until sahod', '₱136 a day', '']);
assert.deepEqual(view.sobres, { drawn: 9, more: 0 });
assert.equal(card({ today: '2026-12-30' }).countText, '1 day until sahod');
// If you spend ₱0, ₱100, ₱300 or ₱600 today, over the other 8 days.
assert.deepEqual(view.whatIf.map(row => [row.spendCentavos, row.perDayCentavos]), [[0, 15318], [10000, 14068], [30000, 11568], [60000, 7818]]);
assert.deepEqual(card({ totalCentavos: 20000 }).whatIf.map(row => row.perDayCentavos), [2500, 1250, 0, 0], 'Spending more than there is leaves ₱0');
assert.deepEqual(card({ today: '2026-12-30' }).whatIf.map(row => row.perDayCentavos), [null, null, null, null], 'Payday tomorrow leaves no other day');

// Petsa de peligro is below the chosen amount, not at it.
assert.equal(DEFAULT_LOW_PER_DAY_CENTAVOS, 15000);
assert.deepEqual([view.low, view.showFirst], [true, true]);
assert.equal(card({ totalCentavos: 135000 }).low, false, 'Exactly ₱150 is not below ₱150');
assert.equal(card({ totalCentavos: 134999 }).low, true);
view = card({ plan: plan('monthly', '2026-12-31', { showLowFirst: false }) });
assert.deepEqual([view.low, view.showFirst], [true, false]);
assert.equal(card({ plan: plan('monthly', '2026-12-31', { lowPerDayCentavos: 10000 }) }).low, false);

// The limit in use: monthly ₱5,000 with ₱4,000 spent leaves ₱1,000 for 10 days.
const spent = ledger([expense('1', 400000, '2026-12-03'), expense('2', 99999, '2026-11-30'), expense('3', 700000, '2026-12-03', 'income')]);
view = card({ totalCentavos: 1000000, data: spent, rules: [rule('Monthly', 500000)] });
assert.deepEqual([view.perDayCentavos, view.source], [10000, 'limit']);
assert.deepEqual(view.whatIf.map(row => [row.perDayCentavos, row.overLimitCentavos]), [[11111, 0], [10000, 0], [7777, 0], [4444, 0]]);
view = card({ totalCentavos: 1000000, data: ledger([expense('1', 525050, '2026-12-03')]), rules: [rule('Monthly', 500000)] });
assert.deepEqual([view.perDayText, view.overText, view.low], ['₱0 a day', '₱250.50 over your limit', true]);
assert.equal(view.whatIf[1].overLimitCentavos, 35050);
// A daily limit starts again tomorrow, so what is left tomorrow follows tomorrow's limit.
view = card({ totalCentavos: 1000000, rules: [rule('Daily', 20000)] });
assert.equal(view.perDayCentavos, 20000);
assert.deepEqual(view.whatIf.map(row => [row.perDayCentavos, row.overLimitCentavos]), [[20000, 0], [20000, 0], [20000, 10000], [20000, 40000]]);
// A custom limit that ends today gives way to the monthly one, which also counts today's spending.
view = card({ totalCentavos: 1000000, rules: [rule('Custom', 50000, '2026-12-20', '2026-12-22'), rule('Monthly', 90000)] });
assert.equal(view.perDayCentavos, 50000);
assert.deepEqual(view.whatIf.map(row => row.perDayCentavos), [10000, 8888, 6666, 3333]);

// Payday itself.
view = card({ today: '2026-12-31', totalCentavos: 310000 });
assert.deepEqual([view.state, view.countText, view.days, view.perDayCentavos], ['today', 'Sahod today', 31, 10000]);
assert.deepEqual(view.sobres, { drawn: 14, more: 17 });
for (const [today, state, text] of [['2026-12-31', 'today', 'Sahod today'], ['2027-01-01', 'past', 'Set your next payday']]) {
  view = card({ plan: plan('once', '2026-12-31'), today });
  assert.deepEqual([view.state, view.countText, view.perDayCentavos, view.perDayText, view.low, view.showFirst, view.whatIf, view.sobres], [state, text, null, '', false, false, [], { drawn: 0, more: 0 }]);
}
assert.throws(() => card({ totalCentavos: 1.5 }), /safe centavos/);

const many = ledger(Array.from({ length: 10000 }, (_, i) => expense(String(i), 100, `2026-${String(1 + i % 12).padStart(2, '0')}-${String(1 + i % 28).padStart(2, '0')}`)));
const start = performance.now(); card({ data: many, rules: [rule('Weekly', 90000)], today: '2026-12-27' }); const took = performance.now() - start;
assert(took < 150, `10,000 records took ${took.toFixed(1)} ms`);
console.log(`Payday checks passed: five schedules, short months, limits, over the limit and what-if. 10,000 records in ${took.toFixed(1)} ms.`);
