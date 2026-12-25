// Patches: each rule, seasons, months under the limit, and old records. Ends with a speed check of
// every new calculation together; the limit is loose so a busy machine still passes.
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const load = require('./load-typescript.cjs').createLoader();
const { threadIndex, monthThread, lastSevenDays, threadStreaks } = load('src/lib/thread.ts');
const { PATCHES, patchFacts, newPatches, patchProgress, patchesToBanig, banigText, seasonText, nextSeasons, shownPatches } = load('src/lib/patches.ts');
const { PATCH_IDS } = load('src/types/daily.ts');

let next = 0;
const spent = (date, amountCentavos = 1000) => ({ id: `e${next++}`, type: 'expense', amountCentavos, category: 'Food', date, paymentMethod: 'Cash', walletId: 'w' });
const days = (month, count, step = 1, first = 1) => Array.from({ length: count }, (_, i) => `${month}-${String(first + i * step).padStart(2, '0')}`);
const rule = (startDate, limitCentavos, more = {}) => ({ id: 'r', cadence: 'Monthly', startDate, endDate: null, limitCentavos, allocations: '[]', ...more });
function facts({ expenses = [], stars = [], goals = [], contributions = [], rules = [], monthlyLimits = [] }, today) {
  const ledger = { wallets: [], transfers: [], changes: [], transactions: expenses.map(row => typeof row === 'string' ? spent(row) : row) };
  const thread = threadIndex(ledger, contributions, stars.map(date => ({ date, createdAt: '' })));
  return patchFacts({ ledger, thread, savings: { goals, contributions }, rules, monthlyLimits, today });
}
const won = (data, today, earned = []) => newPatches(facts(data, today), earned, today).map(patch => patch.patchId);
const progress = (id, data, today) => patchProgress(id, facts(data, today), today);

// Definitions: all nine, each with one short sentence.
assert.deepEqual(PATCHES.map(patch => patch.id).sort(), [...PATCH_IDS].sort());
for (const patch of PATCHES) assert.match(patch.rule, /^[^.]{5,60}\.$/);
assert.deepEqual(PATCHES.filter(patch => patch.months).map(patch => [patch.name, [...patch.months]]), [['Parol', [12]], ['Saranggola', [3, 4, 5]], ['Tag-ulan', [6, 7, 8]]]);

// Nothing yet, then the streak: seven in a row, a star included, over a leap day and a year change.
assert.deepEqual(won({}, '2026-10-10'), []);
assert.deepEqual(won({ expenses: days('2026-10', 6) }, '2026-10-06'), []);
assert.deepEqual(won({ expenses: days('2026-10', 7) }, '2026-10-06'), [], 'A record dated tomorrow does not count yet');
assert.deepEqual(won({ expenses: days('2026-10', 6), stars: ['2026-10-07'] }, '2026-10-07'), ['streak-7']);
assert.deepEqual(won({ expenses: [...days('2028-02', 4, 1, 26), ...days('2028-03', 3)] }, '2028-03-03'), ['streak-7']);
assert.deepEqual(won({ expenses: [...days('2026-12', 4, 1, 28), ...days('2027-01', 3)] }, '2027-01-03'), ['streak-7'], 'Four December days are no Parol');

// A new patch lies loose, is dated today, and an earned one is never given or taken again.
assert.deepEqual(newPatches(facts({ expenses: days('2026-10', 7) }, '2026-10-20'), [], '2026-10-20'), [{ patchId: 'streak-7', earnedOn: '2026-10-20', sewnOn: null }]);
assert.deepEqual(won({ expenses: days('2026-10', 7) }, '2026-10-20', [{ patchId: 'streak-7', earnedOn: '2026-10-07', sewnOn: null }]), []);
// A record undone before the check is not in the records, so it earns nothing.
const undone = days('2026-10', 7); undone.pop(); assert.deepEqual(won({ expenses: undone }, '2026-10-07'), []);

// Savings: exactly ₱10,000 over all goals. A goal at its target fills the alkansya.
const goal = (id, targetCentavos) => ({ id, title: id, targetCentavos }), coin = (goalId, amountCentavos, date = '2026-10-01') => ({ id: `c${next++}`, goalId, amountCentavos, date, note: '' });
const goals = [goal('Phone', 2000000), goal('Trip', 900000)];
assert.deepEqual(won({ goals, contributions: [coin('Phone', 600000), coin('Trip', 399999)] }, '2026-10-10'), []);
assert.deepEqual(won({ goals, contributions: [coin('Phone', 600000), coin('Trip', 400000)] }, '2026-10-10'), ['saved-10000']);
assert.deepEqual(won({ goals, contributions: [coin('Trip', 900000)] }, '2026-10-10'), ['alkansya-full']);

// Days within budget: seven in total, not in a row. Without a limit, only days marked as nothing spent count.
const apart = ['2026-01-05', '2026-02-05', '2026-04-05', '2026-05-05', '2026-09-05', '2026-10-01', '2026-10-09'];
assert.deepEqual(won({ stars: apart }, '2026-10-10'), ['within-budget-7']);
assert.deepEqual(won({ stars: apart, expenses: ['2026-10-09'] }, '2026-10-10'), []);
assert.deepEqual(won({ stars: [...apart.slice(1), '2026-10-11'] }, '2026-10-10'), []);
// The patch it replaced is not given any more, and shown only to those who earned it.
assert(!shownPatches([]).some(patch => patch.id === 'no-spend-3'));
assert(shownPatches([{ patchId: 'no-spend-3', earnedOn: '2026-10-09', sewnOn: null }]).some(patch => patch.id === 'no-spend-3'));

// Seasons: seven days in total, not in a row, within one season of one year.
assert.deepEqual(won({ expenses: days('2026-12', 7, 4) }, '2026-12-31'), ['parol']);
assert.deepEqual(won({ expenses: [...days('2026-12', 6, 4), ...days('2025-12', 6, 4), '2027-01-01'] }, '2027-01-02'), []);
assert.deepEqual(won({ expenses: ['2026-03-01', '2026-03-31', '2026-04-10', '2026-04-30', '2026-05-02', '2026-05-31', '2026-02-28', '2026-06-01'] }, '2026-10-10'), []);
assert.deepEqual(won({ expenses: ['2026-03-01', '2026-03-31', '2026-04-10', '2026-04-30', '2026-05-02', '2026-05-31'], stars: ['2026-05-10'] }, '2026-10-10'), ['saranggola']);
assert.deepEqual(won({ expenses: [...days('2026-06', 3, 5), ...days('2026-07', 2, 9), ...days('2026-08', 2, 30)] }, '2026-08-31'), ['tag-ulan']);

// Month under the limit: finished, used, with a limit on its last day, at or below it as a whole month.
const october = [spent('2026-10-02', 60000), spent('2026-10-31', 40000)], limit = value => [{ month: '2026-10', limitCentavos: value }];
assert.deepEqual(won({ expenses: october, monthlyLimits: limit(100000) }, '2026-10-31'), [], 'Not on the last day');
assert.deepEqual(won({ expenses: october, monthlyLimits: limit(100000) }, '2026-11-01'), ['under-limit']);
assert.deepEqual(won({ expenses: october, monthlyLimits: limit(99999) }, '2026-11-01'), []);
assert.deepEqual(won({ expenses: october }, '2026-11-01'), []);
assert.deepEqual(won({ monthlyLimits: limit(100000), rules: [rule('2026-01-01', 1)] }, '2026-11-01'), [], 'An unused month earns nothing');
assert.deepEqual(won({ expenses: october, rules: [rule('2026-10-20', 100000)] }, '2026-11-01'), ['under-limit']);
assert.deepEqual(won({ expenses: october, rules: [rule('2026-10-20', 99999)] }, '2026-11-01'), [], 'The whole month counts, not only the days since the limit began');
assert.deepEqual(won({ expenses: october, rules: [rule('2026-10-01', 100000, { endDate: '2026-10-31' })] }, '2026-11-01'), ['under-limit']);
assert.deepEqual(won({ expenses: october, rules: [rule('2026-10-01', 100000, { endDate: '2026-10-30' })] }, '2026-11-01'), []);
assert.deepEqual(won({ expenses: october, rules: [rule('2026-10-01', 100000, { cadence: 'Weekly' })] }, '2026-11-01'), []);
assert.deepEqual(won({ expenses: october, monthlyLimits: limit(100000), rules: [rule('2026-10-01', 1)] }, '2026-11-01'), [], 'The newer kind of limit wins, as on Budgets');
assert.deepEqual(won({ expenses: [spent('2028-02-29', 500)], monthlyLimits: [{ month: '2028-02', limitCentavos: 499 }] }, '2028-03-01'), []);
assert.deepEqual(won({ expenses: ['2026-12-31'], monthlyLimits: [{ month: '2026-12', limitCentavos: 1000 }] }, '2027-01-01'), ['under-limit']);

// Old records earn everything they can at the update, in one quiet list.
const history = { expenses: [...days('2025-12', 7), ...days('2026-03', 7), ...days('2026-07', 7)], stars: days('2026-09', 7), goals: [goal('Phone', 1000000)], contributions: [coin('Phone', 1000000)], monthlyLimits: [{ month: '2026-07', limitCentavos: 7000 }] };
assert.deepEqual(won(history, '2027-01-05').sort(), PATCH_IDS.filter(id => id !== 'no-spend-3').sort());

// Progress for a patch not earned yet.
assert.equal(progress('streak-7', { expenses: [...days('2026-10', 5), '2026-10-09', '2026-10-10'] }, '2026-10-10'), '2 of 7 days in a row');
assert.equal(progress('saved-10000', { goals, contributions: [coin('Phone', 450000)] }, '2026-10-10'), '₱4,500 of ₱10,000 saved');
assert.equal(progress('within-budget-7', { stars: ['2026-10-09'] }, '2026-10-10'), '1 of 7 days within budget');
assert.equal(progress('alkansya-full', {}, '2026-10-10'), 'Start an alkansya first');
assert.equal(progress('alkansya-full', { goals, contributions: [coin('Phone', 450000), coin('Trip', 450000)] }, '2026-10-10'), 'Trip is 50% full');
assert.equal(progress('parol', { expenses: days('2026-12', 3) }, '2026-12-05'), '3 of 7 days recorded this season');
assert.equal(progress('parol', { expenses: days('2025-12', 3) }, '2026-12-05'), '0 of 7 days recorded this season');
assert.equal(progress('parol', {}, '2026-11-30'), 'Starts in December');
assert.equal(progress('saranggola', {}, '2026-06-01'), 'Starts in March');
assert.equal(progress('under-limit', {}, '2026-12-05'), 'Set a monthly limit first');
assert.equal(progress('under-limit', { expenses: [spent('2026-12-01', 500)], rules: [rule('2026-12-01', 500)] }, '2026-12-05'), 'December is within its limit so far');
assert.equal(progress('under-limit', { expenses: [spent('2026-12-01', 501)], rules: [rule('2026-12-01', 500)] }, '2026-12-05'), 'Next chance: January');

// When a season is on, in the words of the drawing.
assert.deepEqual(['2026-12-22', '2026-12-30', '2026-12-31', '2026-12-01', '2026-11-30'].map(day => seasonText('parol', day)), ['9 days left', '1 day left', 'Last day', '30 days left', 'December']);
assert.deepEqual(['2026-12-22', '2026-02-28', '2026-03-01', '2026-05-31', '2026-06-01'].map(day => seasonText('saranggola', day)), ['March to May', 'March to May', '91 days left', 'Last day', 'March to May']);
assert.equal(seasonText('tag-ulan', '2026-12-22'), 'June to August'); assert.equal(seasonText('streak-7', '2026-12-22'), '');
assert.deepEqual(['2026-12-22', '2027-01-01', '2026-05-31', '2026-06-01', '2026-09-01'].map(day => nextSeasons(day)[0]), ['parol', 'saranggola', 'saranggola', 'tag-ulan', 'parol']);
assert.deepEqual(nextSeasons('2026-12-22'), ['parol', 'saranggola', 'tag-ulan']);

// Banig opens at five sewn patches. Loose ones do not count.
const owned = (sewn, loose = 0) => PATCH_IDS.slice(0, sewn + loose).map((patchId, i) => ({ patchId, earnedOn: '2026-12-01', sewnOn: i < sewn ? '2026-12-02' : null }));
assert.deepEqual([[], owned(3, 5), owned(4), owned(5), owned(8)].map(patchesToBanig), [5, 2, 1, 0, 0]);
assert.equal(banigText(owned(3)), 'Sew 2 more to use Banig'); assert.equal(banigText(owned(4)), 'Sew 1 more to use Banig'); assert.equal(banigText(owned(5)), '');

// Everything after one quick add, with 10,000 records.
const { pocketFind } = load('src/lib/pocket-finds.ts');
const { limitsPassed, quickAddTap } = load('src/lib/quick-adds.ts');
const today = '2026-12-31', names = ['Jeep', 'Kape', 'Lunch', undefined];
const iso = back => new Date(Date.parse(today + 'T00:00:00Z') - back * 864e5).toISOString().slice(0, 10);
const many = Array.from({ length: 9000 }, (_, i) => ({ ...spent(iso(Math.floor(i / 4)), 100 + i % 900), note: names[i % 4] }));
const ledger = { wallets: [], changes: [], transactions: many, transfers: Array.from({ length: 500 }, (_, i) => ({ id: `t${i}`, fromWalletId: 'a', toWalletId: 'b', amountCentavos: 100, date: iso(i * 3), note: '' })) };
const savings = { goals, contributions: Array.from({ length: 500 }, (_, i) => coin(goals[i % 2].id, 100, iso(i * 5))) };
const stars = Array.from({ length: 200 }, (_, i) => ({ date: iso(2300 + i), createdAt: '' }));
const rules = [rule('2020-01-01', 5000000, { allocations: '[{"category":"Food","limitCentavos":100}]' })];
const parts = {};
const time = (label, work) => { const start = performance.now(), result = work(); (parts[label] ??= []).push(performance.now() - start); return result; };
for (let run = 0; run < 9; run++) time('all', () => {
  time('tap', () => quickAddTap({ chip: { id: 'k', name: 'Kape', category: 'Food', amountCentavos: 4500, position: 0, confirmed: true }, recordId: 'x', today, wallets: [{ id: 'c', name: 'Cash', hidden: false, included: true, configured: true, balanceCentavos: 9e6 }], choices: [] }));
  const thread = time('thread index', () => threadIndex(ledger, savings.contributions, stars));
  time('thread views', () => [lastSevenDays(thread, today), monthThread(thread, '2026-12', today), threadStreaks(thread, today)]);
  time('find', () => assert(pocketFind(ledger, many[0])));
  time('limits', () => assert.equal(limitsPassed(ledger, many[0], { rules, periods: [], monthlyLimitCentavos: null, monthlyAllocations: [] }).length, 1));
  time('patches', () => newPatches(patchFacts({ ledger, thread, savings, rules, monthlyLimits: [], today }), [], today));
});
const middle = times => [...times].sort((a, b) => a - b)[times.length >> 1];
console.log(`10,000 records: ${Object.entries(parts).map(([label, times]) => `${label} ${middle(times).toFixed(1)} ms (first ${times[0].toFixed(1)})`).join(', ')}. Target for all: 50 ms.`);
assert(middle(parts.all) < 500, `All new calculations took ${middle(parts.all).toFixed(0)} ms`);
console.log('Patch checks passed: rules, seasons, months under the limit, old records, progress and Banig.');
