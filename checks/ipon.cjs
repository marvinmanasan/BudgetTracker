// The 52-week ipon: ₱50 more each week, paid in order, worked out from the savings records.
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { createLoader } = require('./load-typescript.cjs');
const { IPON_TARGET_CENTAVOS, IPON_WEEKS, iponCard, iponWeekAmount, runningIpon } = createLoader()('src/lib/ipon.ts');

const goal = { id: 'ipon', title: '52-week ipon', targetCentavos: 6890000, kind: 'ipon', brokenOn: null };
const punch = (week, more = {}) => ({ id: `w${week}`, goalId: 'ipon', amountCentavos: week * 5000, date: '2026-12-24', note: '', week, ...more });
const upTo = weeks => Array.from({ length: weeks }, (_, i) => punch(i + 1));

assert.equal(IPON_WEEKS, 52); assert.equal(IPON_TARGET_CENTAVOS, 6890000);
{ // The rules, the records and the backups use one set of numbers.
  const records = createLoader()('src/lib/daily-records.ts');
  assert.deepEqual([records.IPON_WEEKS, records.IPON_TARGET_CENTAVOS], [IPON_WEEKS, IPON_TARGET_CENTAVOS]);
  for (let week = 1; week <= IPON_WEEKS; week++) assert.equal(records.iponWeekCentavos(week), iponWeekAmount(week));
}
assert.deepEqual([1, 9, 52].map(iponWeekAmount), [5000, 45000, 260000]);
let sum = 0; for (let week = 1; week <= 52; week++) sum += iponWeekAmount(week);
assert.equal(sum, IPON_TARGET_CENTAVOS, 'All weeks make the target');
for (const week of [0, 53, 1.5, -1, NaN]) assert.throws(() => iponWeekAmount(week), /week from 1 to 52/);

let card = iponCard(goal, []);
assert.deepEqual([card.state, card.nextWeek, card.nextAmountCentavos, card.punchedCount, card.savedCentavos], ['running', 1, 5000, 0, 0]);
assert.equal(card.punchText, 'Punch Week 1, ₱50'); assert.equal(card.countText, '0 of 52 weeks punched');
assert.equal(card.weeks.length, 52); assert(card.weeks.every(row => !row.punched));

card = iponCard(goal, upTo(8));
assert.equal(card.punchText, 'Punch Week 9, ₱450', 'The example in the plan');
assert.equal(card.savedCentavos, 180000); assert.equal(card.countText, '8 of 52 weeks punched');
assert.equal(iponCard(goal, upTo(8).reverse()).nextWeek, 9, 'Record order does not matter; several weeks fit on one day');

// Deleting a middle record opens that week, and it is paid before the later ones.
card = iponCard(goal, upTo(8).filter(row => row.week !== 3));
assert.deepEqual([card.nextWeek, card.punchText, card.punchedCount, card.savedCentavos], [3, 'Punch Week 3, ₱150', 7, 165000]);
assert.deepEqual(card.weeks.slice(1, 4).map(row => [row.week, row.punched]), [[2, true], [3, false], [4, true]]);
assert.equal(iponCard(goal, upTo(52).filter(row => row.week !== 52)).punchText, 'Punch Week 52, ₱2,600');

// A corrected punch keeps its week and counts with its new amount.
card = iponCard(goal, [...upTo(7), punch(8, { amountCentavos: 12345 })]);
assert.deepEqual([card.nextWeek, card.punchedCount, card.savedCentavos], [9, 8, 140000 + 12345]);
assert.deepEqual(card.weeks[7], { week: 8, amountCentavos: 40000, punched: true, savedCentavos: 12345 });

// Money recorded without a week counts as saved, but punches nothing. Other goals are ignored.
card = iponCard(goal, [punch(1), punch(null, { id: 'x', amountCentavos: 700 }), { id: 'y', goalId: 'ipon', amountCentavos: 1, date: '2026-01-01', note: '' }, punch(53, { amountCentavos: 1 }), punch(2, { goalId: 'other' })]);
assert.deepEqual([card.nextWeek, card.punchedCount, card.savedCentavos], [2, 1, 5702]);
card = iponCard(goal, [punch(1), punch(1, { id: 'twice' })]);
assert.deepEqual([card.punchedCount, card.weeks[0].savedCentavos, card.savedCentavos], [1, 10000, 10000], 'A week counts once');

card = iponCard(goal, upTo(52));
assert.deepEqual([card.state, card.nextWeek, card.nextAmountCentavos, card.savedCentavos, card.punchText], ['finished', null, null, 6890000, 'All 52 weeks punched']);
assert.equal(iponCard(goal, [...upTo(51), punch(52, { amountCentavos: 1 })]).state, 'finished', 'Finished means every week is punched, also after a correction');
card = iponCard({ ...goal, brokenOn: '2026-12-24' }, upTo(52));
assert.equal(card.state, 'broken');

const ordinary = { id: 'g', title: 'Laptop', targetCentavos: 100 };
assert.equal(runningIpon([ordinary, goal]).id, 'ipon');
assert.equal(runningIpon([ordinary, { ...goal, brokenOn: '2026-12-24' }]), null, 'A broken ipon lets a new one start');
assert.throws(() => iponCard(goal, [punch(1, { amountCentavos: 0 })]), /safe centavos/);
assert.throws(() => iponCard(goal, [punch(1, { amountCentavos: Number.MAX_SAFE_INTEGER }), punch(2)]), /safe/);

const many = [...upTo(52), ...Array.from({ length: 9948 }, (_, i) => punch(null, { id: `m${i}`, goalId: i % 2 ? 'ipon' : 'other', amountCentavos: 100 }))];
const start = performance.now(); iponCard(goal, many); const took = performance.now() - start;
assert(took < 150, `10,000 savings records took ${took.toFixed(1)} ms`);
console.log(`Ipon checks passed: weekly amounts, order, reopened weeks, corrections and the finish. 10,000 records in ${took.toFixed(1)} ms.`);
