// One-tap savings: a coin saves at once, a double tap saves once, Undo lasts 5 seconds and only while its record is untouched.
const assert = require('node:assert/strict'), { createLoader } = require('./load-typescript.cjs');
let clock = 0, timers = [], recommended = 5000, fail = false, gate = null, shown = 0;
global.setTimeout = (work, ms) => { const timer = { work, at: clock + ms }; timers.push(timer); return timer; };
global.clearTimeout = timer => { timers = timers.filter(row => row !== timer); };
performance.now = () => clock;
const pass = ms => { clock += ms; for (const timer of timers.filter(row => row.at <= clock)) { timers = timers.filter(row => row !== timer); timer.work(); } };
const settle = () => new Promise(resolve => setImmediate(resolve));
const goal = { id: 'g', title: 'Trip', targetCentavos: 100000 }, ipon = { id: 'i', title: 'Ipon', targetCentavos: 6890000, kind: 'ipon' };
let data = { goals: [goal, ipon], contributions: [] }, listeners = [], calls = [];
const write = name => async (...args) => {
  calls.push([name, ...args]); if (gate) await gate; if (fail) throw Error('Disk is full.');
  const [first] = args;
  if (name === 'coin') data = { ...data, contributions: [first, ...data.contributions] };
  if (name === 'punch') data = { ...data, contributions: [{ id: first.id, goalId: first.goalId, amountCentavos: first.week * 5000, date: '2026-12-10', note: `Week ${first.week}`, week: first.week }, ...data.contributions] };
  if (name === 'undo') data = { ...data, contributions: data.contributions.filter(row => row.id !== first) };
  if (name === 'break') data = { ...data, goals: data.goals.map(row => row.id === first ? { ...row, brokenOn: '2026-12-10' } : row) };
  return data;
};
const put = next => { data = next; shown++; listeners.forEach(listener => listener()); };
const load = createLoader({
  react: { useSyncExternalStore: (_, get) => get() }, 'react-native': { AccessibilityInfo: { getRecommendedTimeoutMillis: async () => recommended } },
  '../services/feedback': { feedback() {} }, './daily-store': { showSaved: (_, saved) => put(saved) },
  './use-savings': { savingsResource: { get: () => ({ data }), subscribe: listener => { listeners.push(listener); return () => {}; } } },
  '../storage/savings': { recordSavingsContributionWithState: write('coin'), punchIponWeek: write('punch'), undoSavingsContribution: write('undo'), breakOpenGoal: write('break'), openGoalAgain: write('open'), startIpon: write('start') },
});
const taps = load('src/hooks/savings-undo.ts'), undo = () => taps.getSavingsTaps().undo;
(async () => {
  // Two taps while the first still saves, then the quick second half of a double tap.
  let open, accepted = 0; gate = new Promise(resolve => { open = resolve; });
  const first = taps.dropCoin(goal, 5000, () => accepted++);
  assert.equal(accepted, 1, 'The coin falls before the save is done'); assert.equal(taps.getSavingsTaps().busy, true);
  assert.equal(await taps.dropCoin(goal, 5000, () => accepted++), false); clock += 1000; assert.equal(await taps.dropCoin(goal, 5000), false, 'Still saving');
  assert.equal(undo(), null, 'No Undo before the save'); gate = null; open(); assert.equal(await first, true);
  assert.deepEqual([accepted, calls.length, shown, data.contributions.length], [1, 1, 1, 1]);
  assert.deepEqual([data.contributions[0].amountCentavos, data.contributions[0].goalId, data.contributions[0].note], [5000, 'g', '']);
  assert.equal(undo().message, '₱50 saved to Trip.'); assert(!undo().quietMessage.includes('₱'), 'The quiet message has no amount');
  clock += 1000; const again = taps.dropCoin(goal, 5000); clock += 100; assert.equal(await taps.dropCoin(goal, 5000), false, 'The second half of a double tap is ignored'); assert.equal(await again, true);
  assert.equal(data.contributions.length, 2);
  // Five seconds, or longer when the phone asks for it.
  await settle(); pass(4800); assert(undo()); pass(400); assert.equal(undo(), null);
  recommended = 20000; await taps.dropCoin(goal, 5000); await settle(); pass(12000); assert(undo(), 'More time with the accessibility setting'); pass(8100); assert.equal(undo(), null); recommended = 5000;
  // Undo removes that record only. A failed Undo can be tried again.
  clock += 1000; await taps.dropCoin(goal, 7000); const kept = data.contributions.slice(1);
  fail = true; assert.equal(await taps.undoSavings(), false); assert.equal(taps.getSavingsTaps().undoError, 'Disk is full.'); assert(undo()); fail = false;
  assert.equal(await taps.undoSavings(), true); assert.deepEqual(data.contributions, kept); assert.equal(undo(), null); assert.equal(await taps.undoSavings(), false);
  // A punch, and a failure that saves nothing and names its goal.
  clock += 1000; await taps.punchWeek('i', 3, 15000); assert.equal(undo().message, 'Week 3 punched, ₱150 saved.'); assert.deepEqual([calls.at(-1)[1].week, calls.at(-1)[1].goalId], [3, 'i']);
  fail = true; clock += 1000; const before = data; assert.equal(await taps.dropCoin(goal, 5000), false); assert.equal(data, before);
  assert.deepEqual(taps.getSavingsTaps().error, { goalId: 'g', text: 'Disk is full.' }); assert(undo(), 'The older record can still be undone'); fail = false; taps.clearSavingsError(); assert.equal(taps.getSavingsTaps().error, null);
  // Undo goes once its record was corrected or deleted elsewhere, or its goal was broken open.
  put({ ...data, contributions: data.contributions.map(row => ({ ...row })) }); assert(undo(), 'A fresh copy of the same record keeps Undo');
  put({ ...data, contributions: data.contributions.map(row => row.week ? { ...row, amountCentavos: 1 } : row) }); assert.equal(undo(), null, 'A corrected record');
  clock += 1000; await taps.dropCoin(goal, 5000); put({ ...data, contributions: [] }); assert.equal(undo(), null, 'A deleted record');
  clock += 1000; await taps.dropCoin(goal, 100000); clock += 1000; await taps.breakOpen('g'); assert.equal(undo(), null, 'A broken goal');
  clock += 1000; await taps.dropCoin(ipon, 5000); taps.dismissSavingsUndo(); assert.equal(undo(), null);

  // Coin labels stay exact, dates keep another year, the week is named once.
  const { shortDate, recordText, firstGoal } = load('src/lib/savings-screen.ts');
  assert.equal(shortDate('2026-12-08', '2026-12-10'), 'Dec 8'); assert.equal(shortDate('2025-12-08', '2026-12-10'), 'Dec 8, 2025');
  assert.deepEqual(recordText({ week: 9, note: 'Week 9' }), { week: 'Week 9', note: '' }); assert.deepEqual(recordText({ week: 9, note: 'Late' }), { week: 'Week 9', note: 'Late' }); assert.deepEqual(recordText({ note: 'Gift' }), { week: '', note: 'Gift' });
  assert.equal(firstGoal([{ ...goal, brokenOn: '2026-12-01' }, ipon], []), null, 'Neither a broken goal nor the ipon takes typed savings');
  console.log('One-tap savings passed: double taps, 5-second Undo and longer, failures, changed records, broken goals, coin and punch messages.');
})().catch(error => { console.error(error); process.exitCode = 1; });
