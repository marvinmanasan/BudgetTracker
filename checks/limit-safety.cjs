// Limits stay consistent: a phone date that moves back never overlaps recurring limits (which
// blocked every backup), a renamed category keeps its limit and spending, and the restore review
// counts spending limits. Real SQLite, in memory.
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { createLoader } = require('./load-typescript.cjs');

const native = new Map();
const load = createLoader({ 'expo-sqlite': { openDatabaseAsync: async name => {
  const db = native.get(name) ?? new DatabaseSync(':memory:');
  native.set(name, db);
  return {
    execAsync: async sql => db.exec(sql),
    getAllAsync: async (sql, ...args) => db.prepare(sql).all(...args).map(row => ({ ...row })),
    getFirstAsync: async (sql, ...args) => { const row = db.prepare(sql).get(...args); return row ? { ...row } : null; },
    runAsync: async (sql, ...args) => db.prepare(sql).run(...args),
    closeAsync: async () => {},
    withTransactionAsync: async work => { db.exec('BEGIN'); try { await work(); db.exec('COMMIT'); } catch (error) { db.exec('ROLLBACK'); throw error; } },
  };
} } });
const limits = load('src/storage/spending-limits.ts');
const backups = load('src/storage/backup.ts');
const { backupCounts, validateBackup } = load('src/lib/backup.ts');
const choices = load('src/storage/choices.ts');
const { categoryRenames, limitCategory } = load('src/lib/choices.ts');
const budgets = load('src/storage/budgets.ts');
const categories = load('src/storage/categories.ts');
const wallets = load('src/storage/wallets.ts');
const { saveTransaction } = load('src/storage/transactions.ts');
const { categoryBudgetSummary } = load('src/lib/category-budgets.ts');
const { openDatabase } = load('src/storage/database.ts');

const rule = (id, startDate, more = {}) => ({ id, cadence: 'Monthly', startDate, endDate: null, limitCentavos: 100000, allocations: '[]', ...more });
const shape = async name => (await limits.getSpendingLimits(name)).map(row => [row.id, row.startDate, row.endDate]);
const windows = rows => rows.map(row => [row.startDate, row.endDate]);

async function datesMoveBack() {
  // Editing after flying west: "today" is a day before the saved limit started.
  await limits.saveSpendingLimit(rule('a', '2026-12-22'), undefined, 'edit');
  const [a] = await limits.getSpendingLimits('edit');
  await limits.saveSpendingLimit(rule('b', '2026-12-21', { limitCentavos: 5 }), a, 'edit');
  assert.deepEqual(await shape('edit'), [['b', '2026-12-22', null]], 'The edit replaces the newest limit on its own start date');
  await backups.createFinancialBackup('edit');

  // Earlier timelines survive a clock set far back.
  await limits.saveSpendingLimit(rule('old', '2026-01-01', { cadence: 'Weekly' }), undefined, 'history');
  await limits.saveSpendingLimit(rule('new', '2026-04-10', { cadence: 'Daily' }), undefined, 'history');
  await limits.saveSpendingLimit(rule('late', '2026-02-01', { cadence: 'Weekly' }), undefined, 'history');
  assert.deepEqual(await shape('history'), [['late', '2026-04-10', null], ['old', '2026-01-01', '2026-04-09']]);
  await backups.createFinancialBackup('history');

  // A newest limit that already has an end: the next one starts right after it.
  await limits.saveSpendingLimit(rule('ended', '2026-12-10'), undefined, 'ended');
  const [ended] = await limits.getSpendingLimits('ended');
  await limits.deleteSpendingLimit(ended, '2026-12-20', 'ended');
  await limits.saveSpendingLimit(rule('next', '2026-12-05'), undefined, 'ended');
  assert.deepEqual(await shape('ended'), [['next', '2026-12-20', null], ['ended', '2026-12-10', '2026-12-19']]);
  await backups.createFinancialBackup('ended');
}

async function replacingAsksFirst() {
  await limits.saveSpendingLimit(rule('a', '2026-12-10', { limitCentavos: 700 }), undefined, 'ask');
  // Same timeline, later in the month: it counts from the same day, so it would delete the old one.
  const same = rule('b', '2026-12-24');
  assert.equal((await limits.limitReplacedBy(same, undefined, 'ask')).id, 'a');
  assert.deepEqual(await shape('ask'), [['a', '2026-12-10', null]], 'Asking changes nothing');
  await assert.rejects(limits.saveSpendingLimit(same, undefined, 'ask', null), /saved limits changed/, 'Not approved: refused');
  await assert.rejects(limits.saveSpendingLimit(same, undefined, 'ask', 'other'), /saved limits changed/, 'Approval covers one limit only');
  assert.deepEqual(await shape('ask'), [['a', '2026-12-10', null]], 'A refused save changes nothing');
  // A different timeline starts today, so the old one is only ended.
  assert.equal(await limits.limitReplacedBy(rule('c', '2026-12-24', { cadence: 'Weekly' }), undefined, 'ask'), undefined);
  assert.equal(await limits.limitReplacedBy(rule('d', '2026-12-10', { cadence: 'Custom', endDate: '2026-12-31' }), undefined, 'ask'), undefined, 'Custom dates replace nothing');
  const [a] = await limits.getSpendingLimits('ask');
  assert.equal(await limits.limitReplacedBy(same, a, 'ask'), undefined, 'Editing a limit does not ask about itself');
  await limits.saveSpendingLimit(same, undefined, 'ask', 'a');
  assert.deepEqual(await shape('ask'), [['b', '2026-12-10', null]]);
}

async function repairExisting() {
  // A phone that already hit the bug: v14 data with overlapping limits.
  await openDatabase('repair');
  const db = native.get('repair');
  const insert = db.prepare('INSERT INTO spending_limits VALUES(?,?,?,?,?,?)');
  for (const row of [rule('b', '2026-12-21'), rule('a', '2026-12-22'), rule('first', '2026-11-01', { endDate: '2026-12-21' }),
    rule('trip', '2026-12-21', { cadence: 'Custom', endDate: '2026-12-30' })]) insert.run(...Object.values(row));
  await assert.rejects(backups.createFinancialBackup('repair'), /not a valid/, 'Overlap blocks backups');
  db.exec('ALTER TABLE custom_choices DROP COLUMN previousNames; PRAGMA user_version=14');
  const again = createLoader({ 'expo-sqlite': { openDatabaseAsync: async () => ({
    execAsync: async sql => db.exec(sql), getAllAsync: async (sql, ...args) => db.prepare(sql).all(...args),
    getFirstAsync: async (sql, ...args) => db.prepare(sql).get(...args) ?? null, runAsync: async (sql, ...args) => db.prepare(sql).run(...args),
    closeAsync: async () => {}, withTransactionAsync: async work => { db.exec('BEGIN'); await work(); db.exec('COMMIT'); },
  }) } });
  const saved = await again('src/storage/backup.ts').createFinancialBackup('repair');
  const byId = Object.fromEntries(saved.tables.spending_limits.map(row => [row.id, row]));
  assert.deepEqual(windows([byId.first, byId.b, byId.a, byId.trip]), [['2026-11-01', '2026-12-20'], ['2026-12-21', '2026-12-21'], ['2026-12-22', null], ['2026-12-21', '2026-12-30']],
    'Older limits end the day before the next one; custom dates stay');
  assert.equal(backupCounts(saved).find(row => row.table === 'spending_limits').count, 4, 'The restore review counts spending limits');
  assert.deepEqual(backupCounts(saved).map(row => row.table).filter(table => ['quick_adds', 'no_spend_days', 'earned_patches', 'payday', 'activity_order'].includes(table)).sort(),
    ['earned_patches', 'no_spend_days', 'payday', 'quick_adds'], 'The restore review names the daily records too');
  const screen = require('node:fs').readFileSync('src/app/backup.tsx', 'utf8');
  for (const { table } of backupCounts(saved)) assert(new RegExp(`\\b${table}: '`).test(screen), `The restore review has a name for ${table}`);
}

async function renames() {
  const name = 'rename', today = '2026-12-20';
  const food = { category: 'Food', limitCentavos: 1000 };
  await choices.addChoice({ id: 'gym', kind: 'expense', name: ' Gym ' }, name);
  assert.equal((await choices.getChoices('expense', name))[0].name, 'Gym', 'Spaces around a name are removed');
  for (const month of ['2026-11', '2026-12', '2027-01']) {
    await budgets.setMonthlyLimit(month, 200000, null, name);
    await categories.saveCategoryAllocations(month, [food, { category: 'Gym', limitCentavos: 100000 }], name);
  }
  const allocations = JSON.stringify([food, { category: 'Gym', limitCentavos: 50000 }]);
  await limits.saveSpendingLimit(rule('past', '2026-10-01', { allocations }), undefined, name);
  await limits.saveSpendingLimit(rule('now', '2026-12-10', { cadence: 'Weekly', allocations }), undefined, name);
  await wallets.setOpening('wallet-cash', 1000000, name);
  const spend = (id, category, amountCentavos) => saveTransaction({ id, type: 'expense', amountCentavos, category, date: '2026-12-20', paymentMethod: 'Cash', walletId: 'wallet-cash' }, name);
  await spend('before', 'Gym', 30000);
  await choices.renameChoice('gym', 'expense', ' Fitness ', name, today);
  await spend('after', 'Fitness', 50000);

  const plan = async month => (await categories.getCategoryPlan(month, name)).allocations.map(row => row.category);
  assert.deepEqual([await plan('2026-11'), await plan('2026-12'), await plan('2027-01')], [['Food', 'Gym'], ['Fitness', 'Food'], ['Fitness', 'Food']], 'Finished months keep the old name');
  const saved = Object.fromEntries((await limits.getSpendingLimits(name)).map(row => [row.id, JSON.parse(row.allocations).map(item => item.category)]));
  assert.deepEqual(saved, { past: ['Food', 'Gym'], now: ['Food', 'Fitness'] });

  const custom = await choices.getChoices('expense', name);
  const renamed = categoryRenames(custom);
  const ledger = await wallets.getLedger(name);
  assert.deepEqual(ledger.transactions.map(row => row.category).sort(), ['Fitness', 'Gym'], 'Records keep the name they were saved with');
  const december = await categories.getCategoryPlan('2026-12', name);
  const buckets = categoryBudgetSummary(ledger, '2026-12', december.limitCentavos, december.allocations, renamed).buckets;
  assert.deepEqual(buckets.map(row => [row.category, row.spentCentavos]), [['Fitness', 80000], ['Food', 0], ['Everything Else', 0]], 'Spending before and after the rename counts toward the limit');
  assert.equal(limitCategory('Gym', new Set(['Gym']), renamed), 'Gym', 'A limit under the old name still wins');

  // The earlier names survive backup and restore.
  const backup = await backups.createFinancialBackup(name);
  const empty = await backups.createFinancialBackup('restored');
  await backups.restoreFinancialBackup(backup, backups.financialSignature(empty), () => true, 'restored');
  assert.deepEqual([...categoryRenames(await choices.getChoices('expense', 'restored'))], [['Gym', 'Fitness']]);
  for (const bad of ['[]', '["a","a"]', '[""]', '{}', 'x', 5]) {
    const copy = structuredClone(backup);
    copy.tables.custom_choices[0].previousNames = bad;
    assert.throws(() => validateBackup(copy), /not a valid/, `Rejects previousNames ${bad}`);
  }
  const older = structuredClone(backup);
  older.version = 6;
  for (const table of ['quick_adds', 'no_spend_days', 'earned_patches', 'payday', 'bills', 'bill_months', 'low_amounts', 'day_amounts']) delete older.tables[table];
  assert.throws(() => validateBackup(older), /not a valid/, 'Version 6 never had earlier names');
  for (const row of older.tables.custom_choices) delete row.previousNames;
  assert.equal(validateBackup(older).tables.custom_choices[0].previousNames, null);

  // Removing a renamed category while its limit runs would drop the spending under its old name.
  await assert.rejects(choices.removeChoice('gym', 'expense', name, today), /Fitness still has a limit/);
  assert.equal((await choices.getChoices('expense', name)).length, 1, 'A refused removal changes nothing');
  await assert.rejects(choices.removeChoice('gym', 'expense', name, '2027-02-01'), /still has a limit/, 'The weekly limit still runs');
  await choices.addChoice({ id: 'pets', kind: 'expense', name: 'Pets' }, name);
  await choices.renameChoice('pets', 'expense', 'Cats', name, today);
  await choices.removeChoice('pets', 'expense', name, today);
  assert.deepEqual((await choices.getChoices('expense', name)).map(row => row.name), ['Fitness'], 'Without a limit it can be removed');

  // Renaming back, reusing a name, and renaming onto a category that already has a limit.
  await choices.renameChoice('gym', 'expense', 'Gym', name, today);
  assert.deepEqual([...categoryRenames(await choices.getChoices('expense', name))], [['Fitness', 'Gym']]);
  await choices.addChoice({ id: 'fit', kind: 'expense', name: 'Fitness' }, name);
  assert.equal(categoryRenames(await choices.getChoices('expense', name)).size, 0, 'A reused name belongs to the new category');
  await choices.removeChoice('fit', 'expense', name);
  await categories.saveCategoryAllocations('2026-12', [{ category: 'Gym', limitCentavos: 300 }, { category: 'Fitness', limitCentavos: 200 }], name);
  await choices.renameChoice('gym', 'expense', 'Fitness', name, today);
  assert.deepEqual((await categories.getCategoryPlan('2026-12', name)).allocations.map(row => ({ ...row })), [{ category: 'Fitness', limitCentavos: 500 }], 'Two limits for one category are added together');
}

datesMoveBack().then(replacingAsksFirst).then(repairExisting).then(renames)
  .then(() => console.log('Limit safety passed: date moving back, repair of overlaps, category renames, trimmed names, backup v8 and restore counts.'))
  .catch(error => { console.error(error); process.exitCode = 1; });
