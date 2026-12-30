// The 52-week ipon: ₱50 more each week, paid in order, worked out from the savings records.
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { createLoader } = require('./load-typescript.cjs');
const load = createLoader();
const { IPON_WEEKS, iponCard: cardOn, iponPreview, iponWeekOf, runningIpon } = load('src/lib/ipon.ts');
const { IPON_TARGET_CENTAVOS, iponTarget, iponWeekCentavos } = load('src/lib/daily-records.ts');
const iponCard = (goal, records, today = '2026-12-30') => cardOn(goal, records, today);

const goal = { id: 'ipon', title: '52-week ipon', targetCentavos: 6890000, kind: 'ipon', brokenOn: null };
const punch = (week, more = {}) => ({ id: `w${week}`, goalId: 'ipon', amountCentavos: week * 5000, date: '2026-12-24', note: '', week, ...more });
const upTo = weeks => Array.from({ length: weeks }, (_, i) => punch(i + 1));

assert.equal(IPON_WEEKS, 52); assert.equal(IPON_TARGET_CENTAVOS, 6890000);
assert.deepEqual([1, 9, 52].map(week => iponWeekCentavos(goal, week)), [5000, 45000, 260000]);
for (const [plan, step] of [['same', 2000], ['same', 1], ['grows', 500], ['grows', 5000], ['grows', 1234567]]) {
  const target = iponTarget(plan, step); let sum = 0;
  for (let week = 1; week <= 52; week++) sum += iponWeekCentavos({ targetCentavos: target, plan }, week);
  assert.equal(sum, target, `All weeks make the target: ${plan} ${step}`);
}
assert.deepEqual(iponPreview('same', 2000), { targetCentavos: 104000, first: 2000, last: 2000 });
assert.deepEqual(iponPreview('grows', 500), { targetCentavos: 689000, first: 500, last: 26000 });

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

// The same amount every week.
card = iponCard({ ...goal, plan: 'same', targetCentavos: 104000 }, [punch(1, { amountCentavos: 2000 })]);
assert.deepEqual([card.punchText, card.planText, card.weekly, card.marks.slice(0, 3)], ['Punch Week 2, ₱20', '₱20 every week. A late week waits for you.', null, '100']);

// A plan that knows its start day opens a week at a time. A late week still waits, and one from before plans existed is always open.
const dated = { ...goal, plan: 'same', targetCentavos: 104000, startedOn: '2026-12-30' };
card = iponCard(dated, [punch(1, { amountCentavos: 2000 })], '2027-01-03');
assert.deepEqual([card.waits, card.state, card.planText], [true, 'running', 'Week 2 opens on Monday, January 4, 2027.']);
assert.equal(iponCard(dated, [punch(1, { amountCentavos: 2000 })], '2027-01-04').waits, false);
assert.equal(iponCard(dated, [], '2027-03-01').waits, false); assert.equal(iponCard(goal, upTo(8), '2020-01-01').waits, false);

// Any amount: weeks run Monday to Sunday, one save keeps the week, and a missed week restarts only the streak.
assert.deepEqual(['2026-12-27', '2026-12-28', '2026-12-30', '2027-01-03', '2027-01-04', '2027-12-26', '2027-12-27'].map(date => iponWeekOf('2026-12-30', date)), [0, 1, 1, 1, 2, 52, 53]);
const free = { id: 'ipon', title: '52-week ipon', targetCentavos: 1, kind: 'ipon', plan: 'any', startedOn: '2026-12-30' };
const save = (date, amountCentavos = 5000) => ({ id: date + amountCentavos, goalId: 'ipon', amountCentavos, date, note: '' });
const say = (records, today) => { const { weekly, ...rest } = iponCard(free, records, today); return { ...rest, ...weekly }; };
card = say([], '2026-12-30');
assert.deepEqual([card.now, card.streak, card.best, card.nextWeek, card.text, card.state], [1, 0, 0, 1, 'Save any amount to start your streak.', 'running']);
const first = [save('2026-12-28'), save('2026-12-29', 10000)];
card = say(first, '2026-12-30');
assert.deepEqual([card.weekCentavos, card.days, card.today, card.streak, card.punchedCount, card.nextWeek], [15000, [5000, 10000, 0, 0, 0, 0, 0], 2, 1, 1, null], 'The example: ₱50, ₱100 and nothing today');
card = say(first, '2027-01-10');
assert.deepEqual([card.now, card.streak, card.text, card.marks.slice(0, 3)], [2, 1, 'Save any amount by Sunday to keep your streak.', '100'], 'A week that is not over keeps the streak');
card = say([...first, save('2027-01-05')], '2027-01-18');
assert.deepEqual([card.now, card.streak, card.best, card.punchedCount, card.savedCentavos, card.marks.slice(0, 5)], [4, 0, 2, 2, 20000, '11x00'], 'Only the streak restarts');
assert.equal(card.text, 'No savings last week. Your money and 2 weeks are safe. Save any amount to start again.');
card = say([...first, save('2027-01-05'), save('2027-01-18', 1)], '2027-01-18');
assert.deepEqual([card.streak, card.best, card.weekCentavos], [1, 2, 1], 'One centavo starts it again');
card = say([...first, save('2026-12-01', 700)], '2026-12-30'); assert.deepEqual([card.punchedCount, card.savedCentavos], [1, 15700], 'A date before the start counts as money only');
assert.equal(say(first, '2026-12-01').now, 1, 'A phone set back stays in week 1');
card = say([...first, save('2027-01-05')], '2026-12-30'); assert.deepEqual([card.punchedCount, card.marks.slice(0, 2)], [1, '10'], 'A save dated ahead does not count yet');
card = say([...first, save('2027-12-20')], '2027-12-26'); assert.deepEqual([card.now, card.state], [52, 'running']);
card = say([...first, save('2027-12-20')], '2027-12-27'); assert.deepEqual([card.state, card.streak, card.punchText, card.marks.length], ['finished', 1, '2 of 52 weeks saved', 52]);

const ordinary = { id: 'g', title: 'Laptop', targetCentavos: 100 };
assert.equal(runningIpon([ordinary, goal]).id, 'ipon');
assert.equal(runningIpon([ordinary, { ...goal, brokenOn: '2026-12-24' }]), null, 'A broken ipon lets a new one start');
assert.throws(() => iponCard(goal, [punch(1, { amountCentavos: 0 })]), /safe centavos/);
assert.throws(() => iponCard(goal, [punch(1, { amountCentavos: Number.MAX_SAFE_INTEGER }), punch(2)]), /safe/);

const many = [...upTo(52), ...Array.from({ length: 9948 }, (_, i) => punch(null, { id: `m${i}`, goalId: i % 2 ? 'ipon' : 'other', amountCentavos: 100 }))];
const start = performance.now(); iponCard(goal, many); iponCard(free, many); const took = performance.now() - start;
assert(took < 150, `10,000 savings records took ${took.toFixed(1)} ms`);
console.log(`Ipon checks passed: weekly amounts, order, reopened weeks, corrections, the finish, the same amount, and any amount with its streak. 10,000 records in ${took.toFixed(1)} ms.`);
