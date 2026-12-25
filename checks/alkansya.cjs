// Alkansya rules: three coins that fit the goal, the level, the next mark, and which goal shows where.
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { createLoader } = require('./load-typescript.cjs');
const load = createLoader();
const { alkansya, alkansyaCoins, finishedGoals, overviewGoal, savedByGoal, shortPesos } = load('src/lib/alkansya.ts');

const goal = (targetCentavos, more = {}) => ({ id: 'g', title: 'Laptop', targetCentavos, ...more });
const record = (id, goalId, amountCentavos, date) => ({ id, goalId, amountCentavos, date, note: '' });
const pesos = (target, saved = 0) => alkansyaCoins(target * 100, saved * 100).map(coin => coin / 100);

// About 1%, 10% and 20% of the goal, never two the same.
assert.deepEqual(pesos(45000), [500, 5000, 10000], 'The example in the plan');
assert.deepEqual(pesos(500), [20, 50, 100]);
assert.deepEqual(pesos(2000), [20, 100, 500]);
assert.deepEqual(pesos(5000), [50, 500, 1000]);
assert.deepEqual(pesos(10000), [100, 1000, 5000], 'Two shares that round to one coin still give two coins');
assert.deepEqual(pesos(100000), [1000, 5000, 10000]);
assert.deepEqual(pesos(10000000), [1000, 5000, 10000], 'A very large goal keeps three different coins');
assert.deepEqual(alkansyaCoins(Number.MAX_SAFE_INTEGER, 0), [100000, 500000, 1000000]);
const allowed = [20, 50, 100, 500, 1000, 5000, 10000];
for (let target = 1; target <= 300000; target += 37) {
  const coins = alkansyaCoins(target * 100, 0);
  assert(coins.length >= 1 && coins.length <= 3 && coins.every((coin, i) => coin > 0 && coin <= target * 100 && (i === 0 || coin > coins[i - 1])), `Coins for ${target}`);
  assert(coins.every(coin => allowed.includes(coin / 100) || coin === target * 100));
}

// Less than a coin left: the coin becomes the exact amount left, and never overfills the goal.
assert.deepEqual(alkansyaCoins(4500000, 4200000), [50000, 300000]);
assert.deepEqual(alkansyaCoins(4500000, 4499999), [1]);
assert.deepEqual(alkansyaCoins(4500000, 4475025), [24975]);
assert.deepEqual(alkansyaCoins(4500000, 4450000), [50000], 'Exactly one coin left');
assert.deepEqual(pesos(20), [20], 'A ₱20 goal takes one coin');
assert.deepEqual(alkansyaCoins(1, 0), [1]);
assert.deepEqual(alkansyaCoins(4500000, 4500000), [], 'A full alkansya takes no coins');
assert.deepEqual(alkansyaCoins(4500000, 9000000), []);

// Level, state and next mark.
let view = alkansya(goal(4500000), 0);
assert.deepEqual([view.state, view.level, view.remainingCentavos, view.nextMarkText], ['filling', 0, 4500000, '₱11,250 more to a quarter']);
view = alkansya(goal(4500000), 1650000);
assert.equal(view.nextMarkText, '₱6,000 more to halfway', 'The example in the plan');
assert.equal(alkansya(goal(4500000), 1125000).nextMarkText, '₱11,250 more to halfway', 'On a mark, the next one is named');
assert.equal(alkansya(goal(4500000), 1125000).level, 0.25);
assert.equal(alkansya(goal(4500000), 1124999).nextMarkText, '₱0.01 more to a quarter');
assert.equal(alkansya(goal(4500000), 2250000).nextMarkText, '₱11,250 more to three quarters');
assert.equal(alkansya(goal(4500000), 3375000).nextMarkText, '₱11,250 more to full');
view = alkansya(goal(4500000), 4499999);
assert.equal(view.state, 'filling'); assert(view.level < 1); assert.equal(view.nextMarkText, '₱0.01 more to full');
for (const saved of [4500000, 5000000]) {
  view = alkansya(goal(4500000), saved);
  assert.deepEqual([view.state, view.level, view.remainingCentavos, view.coins, view.nextMarkText], ['ready', 1, 0, [], 'Ready to break open']);
}
assert.equal(alkansya(goal(4500000), 4400000).state, 'filling', 'Deleting a record after the goal was reached lowers it again');
view = alkansya(goal(4500000, { brokenOn: '2026-12-24' }), 4500000);
assert.deepEqual([view.state, view.level, view.coins, view.nextMarkText], ['broken', 1, [], 'Broken open on December 24, 2026']);
assert.deepEqual(alkansya(goal(4500000, { brokenOn: '2026-12-24' }), 100).coins, [], 'A broken alkansya takes no coins until it is opened again');
assert.equal(alkansya(goal(4500000, { brokenOn: null, kind: 'goal' }), 100).state, 'filling');
view = alkansya(goal(Number.MAX_SAFE_INTEGER), Number.MAX_SAFE_INTEGER - 1);
assert.equal(view.state, 'filling'); assert(view.level < 1); assert.equal(view.nextMarkText, '₱0.01 more to full');
assert.equal(alkansya(goal(3), 0).nextMarkText, '₱0.01 more to a quarter', 'A mark is never promised early');
assert.throws(() => alkansya(goal(0), 0), /positive savings target/);
assert.throws(() => alkansya(goal(100), 1.5), /safe centavos/);
assert.throws(() => alkansya(goal(100), -1), /safe centavos/);
assert.deepEqual([shortPesos(600000), shortPesos(122550), shortPesos(5)], ['₱6,000', '₱1,225.50', '₱0.05']);

// Goals across the screens.
const goals = [
  { id: 'a', title: 'A', targetCentavos: 1000 }, { id: 'b', title: 'B', targetCentavos: 1000, kind: 'goal', brokenOn: null },
  { id: 'c', title: 'C', targetCentavos: 1000, brokenOn: '2026-12-01' }, { id: 'd', title: 'D', targetCentavos: 1000, brokenOn: '2026-12-20' },
];
const records = [record('1', 'a', 500, '2026-12-02'), record('2', 'b', 1000, '2026-12-03'), record('3', 'c', 1000, '2026-12-24'), record('4', 'd', 1200, '2026-12-19'), record('5', 'a', 1, '2025-01-01')];
assert.deepEqual([...savedByGoal(records)], [['a', 501], ['b', 1000], ['c', 1000], ['d', 1200]]);
assert.equal(overviewGoal(goals, records).id, 'b', 'A full goal still shows, so it can be broken; a broken one does not');
assert.equal(overviewGoal(goals, [...records].reverse()).id, 'b', 'The order of the records does not matter');
assert.equal(overviewGoal(goals, [...records, record('9', 'a', 1, '2026-12-03')]).id, 'a', 'On one day, the later record in the saved order wins');
assert.equal(overviewGoal(goals, []).id, 'a', 'With no records yet, the first unfinished goal');
assert.equal(overviewGoal(goals.slice(2), records), null);
assert.equal(overviewGoal([], []), null);
assert.deepEqual(finishedGoals(goals, savedByGoal(records)).map(row => [row.goal.id, row.savedCentavos]), [['d', 1200], ['c', 1000]], 'Newest finished first');
assert.throws(() => savedByGoal([record('1', 'a', Number.MAX_SAFE_INTEGER, '2026-01-01'), record('2', 'a', 1, '2026-01-01')]), /safe/);

const { savingsLists } = load('src/lib/savings-screen.ts');
let scans = 0;
const counted = records.slice();
counted[Symbol.iterator] = function () { scans++; return records[Symbol.iterator](); };
const lists = savingsLists(goals, counted);
assert.deepEqual(lists.finished.map(row => [row.goal.id, row.savedCentavos]), [['d', 1200], ['c', 1000]]);
assert.equal(scans, 1, 'Open and finished goals share a single scan of contributions');
const many = Array.from({ length: 10000 }, (_, i) => record(String(i), `g${i % 20}`, 100 + i, `20${10 + i % 16}-0${1 + i % 9}-1${i % 10}`));
const manyGoals = Array.from({ length: 20 }, (_, i) => goal(100000000, { id: `g${i}`, brokenOn: i % 2 ? '2026-01-01' : null }));
const start = performance.now();
const saved = savedByGoal(many);
manyGoals.forEach(item => alkansya(item, saved.get(item.id) ?? 0)); overviewGoal(manyGoals, many); finishedGoals(manyGoals, saved);
const took = performance.now() - start;
assert(took < 250, `10,000 savings records took ${took.toFixed(1)} ms`);
console.log(`Alkansya checks passed: coins, marks, states, Overview goal and finished goals. 10,000 records in ${took.toFixed(1)} ms.`);
