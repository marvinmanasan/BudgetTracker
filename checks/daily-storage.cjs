// The records behind the daily features: quick add chips, no-spend days, payday, patches, and the
// coins, ipon weeks and broken goals in savings. Every write returns what a fresh read gives.
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { createLoader } = require('./load-typescript.cjs');

const connections = new Map();
let failOn = null;
// Expo returns plain objects; Node's rows have no prototype, so copy them before comparing.
const plain = row => row ? { ...row } : null;
const load = createLoader({ 'expo-sqlite': { openDatabaseAsync: async name => {
  const db = new DatabaseSync(':memory:'); connections.set(name, db);
  return {
    closeAsync: async () => {},
    execAsync: async sql => db.exec(sql),
    runAsync: async (sql, ...args) => { const result = db.prepare(sql).run(...args); if (failOn?.test(sql)) throw new Error('interrupted'); return result; },
    getAllAsync: async (sql, ...args) => db.prepare(sql).all(...args).map(plain),
    getFirstAsync: async (sql, ...args) => plain(db.prepare(sql).get(...args)),
    withTransactionAsync: async work => { db.exec('BEGIN'); try { await work(); db.exec('COMMIT'); } catch (error) { db.exec('ROLLBACK'); throw error; } },
  };
} } });
const quick = load('src/storage/quick-adds.ts'), noSpend = load('src/storage/no-spend.ts'), payday = load('src/storage/payday.ts');
const patches = load('src/storage/patches.ts'), savings = load('src/storage/savings.ts'), choices = load('src/storage/choices.ts');
const { saveTransaction, deleteTransaction } = load('src/storage/transactions.ts'), { setOpening } = load('src/storage/wallets.ts');

// write: what it returns equals a fresh read. refuse: it changes nothing. Both read with `read`.
function checked(read) {
  return {
    write: async (label, work) => { const saved = await work(); assert.deepEqual(saved, await read(), `${label}: returns the saved state`); return saved; },
    refuse: async (label, work, reason) => { const before = await read(); await assert.rejects(work, reason, label); assert.deepEqual(await read(), before, `${label}: nothing changes`); },
  };
}

async function quickAdds() {
  const name = 'quick', { write, refuse } = checked(() => quick.getQuickAdds(name));
  const names = chips => chips.map(chip => chip.name);
  assert.deepEqual(await quick.getQuickAdds(name), [
    { id: 'quick-jeep', name: 'Jeep', category: 'Transport', amountCentavos: 1300, position: 0, confirmed: false, needsCategory: false },
    { id: 'quick-kape', name: 'Kape', category: 'Food', amountCentavos: 4500, position: 1, confirmed: false, needsCategory: false },
    { id: 'quick-lunch', name: 'Lunch', category: 'Food', amountCentavos: 12000, position: 2, confirmed: false, needsCategory: false },
  ], 'A new user starts with three chips that still ask for their price');

  let chips = await write('Confirm', () => quick.confirmQuickAddPrice('quick-jeep', 1500, name));
  assert.deepEqual([chips[0].amountCentavos, chips[0].confirmed, chips[1].confirmed], [1500, true, false]);
  for (const amount of [0, -1, 1.5, NaN, Number.MAX_SAFE_INTEGER + 1]) await refuse(`Price ${amount}`, () => quick.confirmQuickAddPrice('quick-kape', amount, name), /centavos/);
  await refuse('Missing chip', () => quick.confirmQuickAddPrice('gone', 100, name), /no longer exists/);

  const chip = (id, label, more = {}) => ({ id, name: label, category: 'Food', amountCentavos: 1000, ...more });
  const draft = chip('a', '  Fishball ');
  const adding = quick.addQuickAdd(draft, name); draft.name = 'Changed while saving';
  chips = await adding;
  assert.deepEqual(chips[3], { ...chip('a', 'Fishball'), position: 3, confirmed: true, needsCategory: false }, 'A typed price is confirmed, and the chip goes last');
  await refuse('Double tap on Add', () => quick.addQuickAdd(chip('a', 'Fishball'), name), /already saved/);
  for (const taken of ['Jeep', ' JEEP ', 'jeep']) await refuse(`Name ${taken}`, () => quick.addQuickAdd(chip('b', taken), name), /already uses/);
  for (const [label, bad] of [['Blank name', { name: ' ' }], ['Long name', { name: 'x'.repeat(61) }], ['No name', { name: null }], ['Zero amount', { amountCentavos: 0 }], ['Text amount', { amountCentavos: '100' }],
    ['Unknown category', { category: 'Nope' }], ['Income category', { category: 'Salary' }], ['No category', { category: undefined }], ['Blank ID', { id: ' ' }]]) {
    await refuse(label, () => quick.addQuickAdd(chip('b', 'New', bad), name));
    if (label !== 'Blank ID') await refuse(`Edit: ${label}`, () => quick.updateQuickAdd({ ...chip('a', 'New'), ...bad }, name));
  }
  await quick.addQuickAdd(chip('b', 'Load'), name);
  await write('Sixth', () => quick.addQuickAdd(chip('c', 'Tubig'), name));
  await refuse('Seventh', () => quick.addQuickAdd(chip('d', 'Yosi'), name), /up to 6/);

  chips = await write('Edit', () => quick.updateQuickAdd(chip('quick-kape', 'KAPE', { amountCentavos: 5000 }), name));
  assert.deepEqual([chips[1].name, chips[1].amountCentavos, chips[1].confirmed, chips[1].position], ['KAPE', 5000, true, 1], 'A chip may keep its own name, and an edit confirms the price');
  await refuse('Edit to a used name', () => quick.updateQuickAdd(chip('a', 'load'), name), /already uses/);
  await refuse('Edit a missing chip', () => quick.updateQuickAdd(chip('gone', 'Gone'), name), /no longer exists/);

  chips = await write('Reorder', () => quick.reorderQuickAdds(['c', 'quick-jeep', 'b', 'quick-lunch', 'quick-kape', 'a'], name));
  assert.deepEqual([names(chips), chips.map(row => row.position)], [['Tubig', 'Jeep', 'Load', 'Lunch', 'KAPE', 'Fishball'], [0, 1, 2, 3, 4, 5]]);
  for (const ids of [[], ['c'], ['c', 'c', 'b', 'quick-lunch', 'quick-kape', 'a'], ['c', 'x', 'b', 'quick-lunch', 'quick-kape', 'a']]) await refuse('Bad order', () => quick.reorderQuickAdds(ids, name), /changed/);
  failOn = /SET position=\?/;
  await refuse('Interrupted reorder', () => quick.reorderQuickAdds(['a', 'b', 'c', 'quick-lunch', 'quick-kape', 'quick-jeep'], name), /interrupted/);
  failOn = null;
  chips = await write('Remove', () => quick.removeQuickAdd('b', name));
  assert.deepEqual([names(chips), chips.map(row => row.position)], [['Tubig', 'Jeep', 'Lunch', 'KAPE', 'Fishball'], [0, 1, 2, 3, 4]], 'Removing closes the gap');
  assert.deepEqual(await quick.removeQuickAdd('b', name), chips, 'A second tap on Remove changes nothing');
  assert.equal((await quick.addQuickAdd(chip('d', 'Load'), name)).at(-1).position, 5, 'A removed name and place are free again');
}

async function chipCategories() {
  const name = 'categories', chip = async () => (await quick.getQuickAdds(name)).find(row => row.id === 'gym');
  await choices.addChoice({ id: 'g', kind: 'expense', name: 'Gym' }, name);
  await choices.addChoice({ id: 'i', kind: 'income', name: 'Side Job' }, name);
  await quick.addQuickAdd({ id: 'gym', name: 'Gym day', category: 'Gym', amountCentavos: 5000 }, name);
  await choices.renameChoice('g', 'expense', 'Fitness', name);
  assert.deepEqual([(await chip()).category, (await chip()).needsCategory], ['Fitness', false], 'A chip follows its category');
  failOn = /UPDATE quick_adds SET category/;
  await assert.rejects(choices.renameChoice('g', 'expense', 'Sports', name), /interrupted/);
  failOn = null;
  assert.equal((await choices.getChoices('expense', name))[0].name, 'Fitness', 'The rename and the chip save together or not at all');
  await choices.renameChoice('i', 'income', 'Fitness', name);
  await choices.renameChoice('i', 'income', 'Sideline', name);
  assert.equal((await chip()).category, 'Fitness', 'An income source with the same name does not move the chip');
  await choices.removeChoice('g', 'expense', name);
  assert.deepEqual([(await chip()).category, (await chip()).needsCategory], ['Fitness', true], 'A removed category asks for a new one');
  assert.equal((await quick.getQuickAdds(name)).filter(row => row.needsCategory).length, 1, 'Other chips are not affected');
  assert.equal((await quick.confirmQuickAddPrice('gym', 100, name)).find(row => row.id === 'gym').needsCategory, true);
  const fixed = await quick.updateQuickAdd({ id: 'gym', name: 'Gym day', category: 'Other', amountCentavos: 5000 }, name);
  assert.equal(fixed.find(row => row.id === 'gym').needsCategory, false);
}

async function noSpendDays() {
  const name = 'days', today = '2026-12-15', { write, refuse } = checked(() => noSpend.getNoSpendDays(name));
  await setOpening('wallet-cash', 100000, name);
  const spend = (id, type, date) => saveTransaction({ id, type, amountCentavos: 100, category: 'Food', date, paymentMethod: 'Cash', walletId: 'wallet-cash' }, name);
  await spend('e', 'expense', '2026-12-10'); await spend('i', 'income', '2026-12-11');
  let days = await write('Mark today', () => noSpend.markNoSpendDay(today, name, today));
  assert.match(days[0].createdAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  assert.deepEqual(await noSpend.markNoSpendDay(today, name, today), days, 'A double tap keeps one row and its time');
  days = await write('Mark a day with income only', () => noSpend.markNoSpendDay('2026-12-11', name, today));
  assert.deepEqual(days.map(day => day.date), ['2026-12-11', today]);
  await refuse('A day with an expense', () => noSpend.markNoSpendDay('2026-12-10', name, today), /already has an expense/);
  await refuse('Tomorrow', () => noSpend.markNoSpendDay('2026-12-16', name, today), /today or an earlier/);
  for (const bad of ['2026-02-30', '', null, '2026-12-1']) await refuse(`Date ${bad}`, () => noSpend.markNoSpendDay(bad, name, today));
  await spend('later', 'expense', today);
  assert.equal((await noSpend.getNoSpendDays(name)).length, 2, 'An expense added later leaves the mark, so deleting it brings the star back');
  await deleteTransaction('later', name);
  assert.deepEqual((await write('Unmark', () => noSpend.unmarkNoSpendDay(today, name))).map(day => day.date), ['2026-12-11']);
  assert.equal((await noSpend.unmarkNoSpendDay(today, name)).length, 1, 'Unmarking twice changes nothing');
}

async function paydayPlan() {
  const name = 'payday', { write, refuse } = checked(() => payday.getPaydayPlan(name));
  const plan = { cadence: 'semimonthly', anchorDate: '2026-12-15', lowPerDayCentavos: 15000, showLowFirst: true };
  assert.equal(await payday.getPaydayPlan(name), null);
  assert.deepEqual(await write('Save', () => payday.savePaydayPlan(plan, name)), plan);
  for (const cadence of ['weekly', 'biweekly', 'monthly', 'once']) assert.equal((await write(cadence, () => payday.savePaydayPlan({ ...plan, cadence, showLowFirst: false, lowPerDayCentavos: 0 }, name))).cadence, cadence);
  assert.equal(connections.get(name).prepare('SELECT COUNT(*) AS n FROM payday').get().n, 1, 'There is one schedule');
  for (const bad of [{ cadence: 'daily' }, { anchorDate: '2026-02-29' }, { lowPerDayCentavos: -1 }, { lowPerDayCentavos: 0.5 }, { showLowFirst: 1 }]) await refuse(JSON.stringify(bad), () => payday.savePaydayPlan({ ...plan, ...bad }, name));
  assert.equal(await write('Clear', () => payday.clearPaydayPlan(name)), null);
  assert.equal(await payday.clearPaydayPlan(name), null);
}

async function earnedPatches() {
  const name = 'patches', { write, refuse } = checked(() => patches.getEarnedPatches(name));
  let earned = await write('Earn two', () => patches.addEarnedPatches(['streak-7', 'parol'], '2026-12-07', name));
  assert.deepEqual(earned, [{ patchId: 'streak-7', earnedOn: '2026-12-07', sewnOn: null }, { patchId: 'parol', earnedOn: '2026-12-07', sewnOn: null }]);
  earned = await write('Sew', () => patches.sewPatch('parol', '2026-12-08', name));
  assert.equal(earned[1].sewnOn, '2026-12-08');
  assert.deepEqual(await patches.sewPatch('parol', '2026-12-09', name), earned, 'A second tap keeps the first date');
  assert.deepEqual((await patches.addEarnedPatches(['parol', 'streak-7', 'tag-ulan', 'tag-ulan'], '2026-12-20', name)).slice(0, 2), earned, 'Earning again changes neither date nor stitches');
  assert.equal((await patches.getEarnedPatches(name)).length, 3);
  assert.deepEqual(await patches.addEarnedPatches([], '2026-12-20', name), await patches.getEarnedPatches(name));
  await refuse('Unknown patch', () => patches.addEarnedPatches(['saved-10000', 'gold'], '2026-12-20', name), /does not exist/);
  await refuse('Bad date', () => patches.addEarnedPatches(['saved-10000'], '2026-12-32', name));
  await refuse('Sew an unearned patch', () => patches.sewPatch('saranggola', '2026-12-20', name), /Earn this patch/);
}

async function alkansya() {
  const name = 'alkansya', { write, refuse } = checked(() => savings.getSavings(name));
  const goal = { id: 'g', title: 'Motor', targetCentavos: 100000 }, coin = (id, amountCentavos) => ({ id, goalId: 'g', amountCentavos, date: '2026-12-15', note: '' });
  await write('New goal', () => savings.saveSavingsGoalWithState(goal, name));
  assert.deepEqual((await savings.getSavings(name)).goals, [goal], 'An ordinary goal reads as before');
  await write('Coin', () => savings.recordSavingsContributionWithState(coin('c1', 50000), name));
  await refuse('Double tap on a coin', () => savings.recordSavingsContributionWithState(coin('c1', 50000), name), /UNIQUE/);
  await refuse('A coin for an ipon week', () => savings.recordSavingsContributionWithState({ ...coin('c2', 5000), week: 1 }, name), /ipon card/);
  await refuse('A coin for a missing goal', () => savings.recordSavingsContributionWithState({ ...coin('c2', 5000), goalId: 'x' }, name), /not found/);
  await refuse('Break too early', () => savings.breakOpenGoal('g', '2026-12-15', name), /not reached/);
  const before = await savings.getSavings(name);
  await savings.recordSavingsContributionWithState(coin('c2', 50000), name);
  assert.deepEqual(await write('Undo', () => savings.undoSavingsContribution('c2', name)), before, 'Undo returns the exact old savings');
  await refuse('Second Undo', () => savings.undoSavingsContribution('c2', name), /already removed/);
  await savings.recordSavingsContribution(coin('c2', 50000), name);

  const broken = await write('Break open', () => savings.breakOpenGoal('g', '2026-12-16', name));
  assert.equal(broken.goals[0].brokenOn, '2026-12-16');
  assert.deepEqual(await savings.breakOpenGoal('g', '2026-12-17', name), broken, 'A second tap keeps the first date');
  const c1 = broken.contributions.find(row => row.id === 'c1');
  await refuse('Coin after breaking', () => savings.recordSavingsContribution(coin('c3', 1), name), /Open it again/);
  await refuse('Correction after breaking', () => savings.updateSavingsContribution({ ...c1, amountCentavos: 1 }, c1, name), /Open it again/);
  await refuse('Delete after breaking', () => savings.deleteSavingsContribution(c1, name), /Open it again/);
  await refuse('Undo after breaking', () => savings.undoSavingsContribution('c1', name), /Open it again/);
  await refuse('New target after breaking', () => savings.saveSavingsGoal({ ...goal, targetCentavos: 200000 }, name), /Open it again/);
  const renamed = await write('Rename after breaking', () => savings.saveSavingsGoalWithState({ ...goal, title: 'Motor na!' }, name));
  assert.equal(renamed.goals[0].brokenOn, '2026-12-16', 'An edit keeps the goal broken');
  await refuse('Delete with an unbroken copy', () => savings.deleteSavingsGoal({ ...goal, title: 'Motor na!' }, broken.contributions, name), /changed/);

  await write('Open again', () => savings.openGoalAgain('g', name));
  assert.equal((await savings.getSavings(name)).goals[0].brokenOn, undefined);
  await savings.openGoalAgain('g', name);
  const lower = await write('Correction', () => savings.updateSavingsContributionWithState({ ...c1, amountCentavos: 100 }, c1, name));
  await refuse('Break below the target', () => savings.breakOpenGoal('g', '2026-12-16', name), /not reached/);
  await write('Delete a record', () => savings.deleteSavingsContributionWithState(lower.contributions.find(row => row.id === 'c1'), name));
  for (const work of [savings.breakOpenGoal('x', '2026-12-16', name), savings.openGoalAgain('x', name)]) await assert.rejects(work, /not found/);
  const last = await savings.getSavings(name);
  assert.deepEqual(await savings.deleteSavingsGoalWithState(last.goals[0], last.contributions, name), { goals: [], contributions: [] });
}

async function ipon() {
  const name = 'ipon', { write, refuse } = checked(() => savings.getSavings(name)), date = '2026-12-15';
  const punch = (week, id = `w${week}`, goalId = 'i') => savings.punchIponWeek({ id, goalId, week, date }, name);
  const weeks = async () => (await savings.getSavings(name)).contributions.filter(row => row.goalId === 'i').map(row => row.week).filter(Boolean).sort((a, b) => a - b);
  await savings.saveSavingsGoal({ id: 'g', title: 'Motor', targetCentavos: 100 }, name);
  const started = await write('Start', () => savings.startIpon({ id: 'i', plan: 'grows', stepCentavos: 5000, date: '2025-12-15' }, name));
  assert.deepEqual(started.goals[1], { id: 'i', title: '52-week ipon', targetCentavos: 6890000, kind: 'ipon', plan: 'grows', startedOn: '2025-12-15' });
  const starts = await Promise.allSettled([savings.startIpon({ id: 'j', title: 'Isa pa', plan: 'any' }, name), savings.startIpon({ id: 'i', plan: 'any' }, name)]);
  assert(starts.every(result => result.status === 'rejected' && /One 52-week ipon/.test(result.reason.message)), 'One ipon runs at a time');

  await refuse('Week 2 first', () => punch(2), /Punch week 1 first/);
  const first = await write('Week 1', () => punch(1));
  assert.deepEqual(first.contributions, [{ id: 'w1', goalId: 'i', amountCentavos: 5000, date, note: 'Week 1', week: 1 }]);
  const taps = await Promise.allSettled([punch(2, 'tap-1'), punch(2, 'tap-2'), punch(2, 'tap-1')]);
  assert.deepEqual(taps.map(result => result.status), ['fulfilled', 'rejected', 'rejected'], 'A double tap punches once');
  assert.match(taps[1].reason.message, /Week 2 is already punched/);
  assert.deepEqual(await weeks(), [1, 2]);
  failOn = /INSERT INTO savings_contributions/;
  await refuse('Interrupted punch', () => punch(3), /interrupted/);
  failOn = null;
  for (const week of [0, 53, 1.5, '3', null]) await refuse(`Week ${week}`, () => punch(week, 'bad'), /1 to 52/);
  await refuse('Punch an ordinary goal', () => punch(1, 'bad', 'g'), /Only the 52-week ipon/);
  await refuse('Punch a missing goal', () => punch(1, 'bad', 'x'), /not found/);

  for (const week of [3, 4, 5]) await punch(week);
  const record = (await savings.getSavings(name)).contributions.find(row => row.week === 3);
  assert.equal(record.amountCentavos, 15000);
  await refuse('A paid week with less than its amount', () => savings.updateSavingsContribution({ ...record, amountCentavos: 14999 }, record, name), /Week 3 needs ₱150/);
  await refuse('Another date', () => savings.updateSavingsContribution({ ...record, date: '2026-12-14' }, record, name), /cannot change/);
  await savings.updateSavingsContribution({ ...record, amountCentavos: 15100, note: 'Sobra' }, record, name);
  assert.deepEqual(await weeks(), [1, 2, 3, 4, 5], 'A corrected week stays punched');
  await savings.deleteSavingsContribution({ ...record, amountCentavos: 15100, note: 'Sobra' }, name);
  await refuse('Week 6 while week 3 is open', () => punch(6), /Punch week 3 first/);
  await punch(3, 'again');
  await write('Undo a punch', () => savings.undoSavingsContribution('w5', name));
  assert.deepEqual(await weeks(), [1, 2, 3, 4], 'Undo opens the week again');

  await refuse('Another target', () => savings.saveSavingsGoal({ id: 'i', title: 'Ipon', targetCentavos: 1 }, name), /cannot change/);
  await refuse('Goal to ipon', () => savings.saveSavingsGoal({ id: 'g', title: 'Motor', targetCentavos: 100, kind: 'ipon' }, name), /swapped/);
  await refuse('New ipon through the goal form', () => savings.saveSavingsGoal({ id: 'n', title: 'New', targetCentavos: 6890000, kind: 'ipon' }, name), /swapped/);
  await savings.saveSavingsGoal({ id: 'i', title: 'Ipon 2027', targetCentavos: 6890000 }, name);
  assert.equal((await savings.getSavings(name)).goals[1].kind, 'ipon', 'The old goal form keeps the kind');

  for (let week = 5; week <= 51; week++) await punch(week, `full-${week}`);
  await refuse('Break at week 51', () => savings.breakOpenGoal('i', date, name), /not reached/);
  const full = await punch(52);
  assert.equal(full.contributions.reduce((sum, row) => sum + row.amountCentavos, 0), 6890000, 'All 52 weeks make ₱68,900');
  await savings.updateSavingsContribution({ ...full.contributions.find(row => row.week === 52), amountCentavos: 260001 }, full.contributions.find(row => row.week === 52), name);
  await write('Break a full card with a corrected week', () => savings.breakOpenGoal('i', date, name));
  await refuse('Punch a broken ipon', () => punch(1, 'late'), /Open it again/);
  await write('Next ipon', () => savings.startIpon({ id: 'i2', title: 'Ipon 2028', plan: 'grows', stepCentavos: 5000, date }, name));
  await refuse('Open the old one while another runs', () => savings.openGoalAgain('i', name), /One 52-week ipon/);
  await punch(1, 'next-1', 'i2');
  // The database itself refuses what the rules above prevent.
  const db = connections.get(name);
  assert.throws(() => db.exec("UPDATE savings_goals SET brokenOn=NULL WHERE id='i'"), /UNIQUE/);
  assert.throws(() => db.exec("INSERT INTO savings_contributions VALUES('x','i2',1,'2026-12-15','',1)"), /UNIQUE/);
  for (const sql of ["UPDATE savings_goals SET kind='jar'", "INSERT INTO savings_contributions VALUES('x','i2',1,'2026-12-15','',53)", "UPDATE quick_adds SET position=6 WHERE id='quick-jeep'", "UPDATE quick_adds SET amountCentavos=0",
    "INSERT INTO payday VALUES(2,'weekly','2026-12-15',0,0)", "INSERT INTO payday VALUES(1,'daily','2026-12-15',0,0)", "INSERT INTO earned_patches VALUES('gold','2026-12-15',NULL)"]) assert.throws(() => db.exec(sql), /CHECK/, sql);
}

// The same amount every week, and any amount with a weekly streak.
async function iponPlans() {
  const name = 'ipon-plans', { write, refuse } = checked(() => savings.getSavings(name));
  const start = more => () => savings.startIpon({ id: 's', plan: 'same', stepCentavos: 2000, date: '2026-12-15', ...more }, name);
  for (const stepCentavos of [0, -1, 1.5, NaN, undefined]) await refuse(`Amount ${stepCentavos}`, start({ stepCentavos }), /centavos/);
  await refuse('Too large', start({ stepCentavos: Number.MAX_SAFE_INTEGER }), /too large/);
  const same = await write('Same', start());
  assert.deepEqual(same.goals[0], { id: 's', title: '52-week ipon', targetCentavos: 104000, kind: 'ipon', plan: 'same', startedOn: '2026-12-15' });
  for (const week of [1, 2]) await savings.punchIponWeek({ id: `s${week}`, goalId: 's', week, date: '2026-12-22' }, name);
  await refuse('Ahead of its week', () => savings.punchIponWeek({ id: 's3', goalId: 's', week: 3, date: '2026-12-27' }, name), /Week 3 is not open yet/);
  await refuse('With the phone set back', () => savings.punchIponWeek({ id: 's3', goalId: 's', week: 3, date: '2026-12-21' }, name), /not open|later date/);
  await write('On its Monday', () => savings.punchIponWeek({ id: 's3', goalId: 's', week: 3, date: '2026-12-28' }, name));
  assert.deepEqual((await savings.getSavings(name)).contributions.map(row => row.amountCentavos), [2000, 2000, 2000]);
  await savings.deleteSavingsGoal(same.goals[0], (await savings.getSavings(name)).contributions, name);

  const any = await write('Any', () => savings.startIpon({ id: 'a', plan: 'any', date: '2026-12-30' }, name));
  assert.deepEqual(any.goals[0], { id: 'a', title: '52-week ipon', targetCentavos: 1, kind: 'ipon', plan: 'any', startedOn: '2026-12-30' });
  await refuse('Punch without an amount', () => savings.punchIponWeek({ id: 'p', goalId: 'a', week: 1 }, name), /set amount/);
  const coin = (id, amountCentavos, date, today = date) => savings.recordSavingsContributionWithState({ id, goalId: 'a', amountCentavos, date, note: '' }, name, today);
  await write('Wednesday', () => coin('m', 5000, '2026-12-30')); await write('Two weeks later', () => coin('t', 10000, '2027-01-13'));
  // A missed week cannot be filled in afterwards, and a later one not ahead.
  await refuse('An old date', () => coin('x', 100, '2027-01-06', '2027-01-13'), /counts on the day/);
  await refuse('A later date', () => coin('x', 100, '2027-01-20', '2027-01-13'), /counts on the day/);
  await refuse('The phone set back to the missed week', () => coin('x', 100, '2027-01-06'), /later date/);
  await refuse('The phone set back before the start', () => coin('x', 100, '2026-12-01'), /later date/);
  const kept = (await savings.getSavings(name)).contributions.find(row => row.id === 't');
  await refuse('Moved into the missed week', () => savings.updateSavingsContribution({ ...kept, date: '2027-01-06' }, kept, name), /cannot change/);
  await savings.updateSavingsContribution({ ...kept, amountCentavos: 100 }, kept, name);
  const newest = createdAt => connections.get(name).prepare("INSERT INTO transactions(id,type,amountCentavos,category,date,paymentMethod,walletId,createdAt) VALUES(?,'expense',1,'Food','2027-01-13','Cash','wallet-cash',?)").run(createdAt, createdAt);
  newest(new Date(Date.now() + 60000).toISOString()); await write('A clock corrected by a minute', () => coin('u', 100, '2027-01-14'));
  newest(new Date(Date.now() + 3600000).toISOString()); await refuse('An expense from later than now', () => coin('x', 100, '2027-01-14'), /saved later than now, on \d{4}-/);
  await refuse('After the last week', () => coin('x', 100, '2027-12-27'), /weeks are over/);
  await refuse('Break before the last week is over', () => savings.breakOpenGoal('a', '2027-12-26', name), /not reached/);
  await refuse('Another target', () => savings.saveSavingsGoal({ id: 'a', title: 'Ipon', targetCentavos: 500 }, name), /cannot change/);
  await savings.saveSavingsGoal({ id: 'a', title: 'Ipon ko', targetCentavos: 1 }, name);
  await refuse('Delete with an old copy', () => savings.deleteSavingsGoal({ id: 'a', title: 'Ipon ko', targetCentavos: 1, kind: 'ipon' }, [], name), /changed/);
  await write('Break after 52 weeks', () => savings.breakOpenGoal('a', '2027-12-27', name));
  assert.throws(() => connections.get(name).exec("UPDATE savings_goals SET plan='daily'"), /CHECK/);
}

// The shared copies: a save shows at once, and a restore or reset refreshes them with all the others.
async function sharedCopies() {
  const idle = [];
  globalThis.requestIdleCallback = work => idle.push(work);
  const daily = load('src/hooks/daily-store.ts'), { refreshAllSharedData } = load('src/hooks/shared-store.ts');
  const resources = [daily.quickAddsResource, daily.noSpendResource, daily.paydayResource, daily.patchesResource];
  await Promise.all(resources.map(resource => resource.preload()));
  assert.deepEqual(resources.map(resource => [resource.get().loaded, Array.isArray(resource.get().data) ? resource.get().data.length : resource.get().data]), [[true, 3], [true, 0], [true, null], [true, 0]]);
  daily.showSaved(daily.patchesResource, await patches.addEarnedPatches(['parol'], '2026-12-07'));
  const shown = daily.patchesResource.get().data;
  assert.equal(shown.length, 1, 'A saved patch shows at once');
  idle.splice(0).forEach(work => work()); await daily.patchesResource.refreshIfStale();
  assert.equal(daily.patchesResource.get().data, shown, 'The background check finds the same records and redraws nothing');
  await quick.removeQuickAdd('quick-jeep'); await noSpend.markNoSpendDay('2026-12-01', undefined, '2026-12-15');
  await payday.savePaydayPlan({ cadence: 'weekly', anchorDate: '2026-12-18', lowPerDayCentavos: 15000, showLowFirst: true }); await patches.sewPatch('parol', '2026-12-08');
  await refreshAllSharedData();
  assert.deepEqual([daily.quickAddsResource.get().data.length, daily.noSpendResource.get().data.length, daily.paydayResource.get().data.cadence, daily.patchesResource.get().data[0].sewnOn], [2, 1, 'weekly', '2026-12-08'], 'refreshAllSharedData covers the four new kinds');
}

(async () => {
  try {
    for (const check of [quickAdds, chipCategories, noSpendDays, paydayPlan, earnedPatches, alkansya, ipon, iponPlans, sharedCopies]) await check();
    console.log('Daily storage passed: quick adds, categories, no-spend days, payday, patches, coins, breaking, ipon weeks, double taps, rollback and shared copies.');
  } finally { for (const db of connections.values()) db.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
