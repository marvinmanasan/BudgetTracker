const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createLoader } = require('./load-typescript.cjs');

const load = createLoader();
const { validateBackup, assignLegacyTransactionsToCash, parseBackup, serializeBackup, backupColumns, BACKUP_MAX_BYTES } = load('src/lib/backup.ts');
const stamp = '2026-11-13 12:00:00';
const fixture = {
  format: 'bulsa-financial-backup', version: 2, createdAt: '2026-11-13T04:00:00.000Z',
  tables: {
    custom_choices: [{ id: 'custom-expense', kind: 'expense', name: 'Everything Else', nameKey: 'everything else' }, { id: 'custom-income', kind: 'income', name: '  Weekend Pay  ', nameKey: 'weekend pay' }],
    wallets: [{ id: 'cash', name: 'Cash', nameKey: 'cash', included: 1, hidden: 0, createdAt: stamp, updatedAt: stamp }, { id: 'bank', name: 'Bank', nameKey: 'bank', included: 0, hidden: 1, createdAt: stamp, updatedAt: stamp }],
    transactions: [{ id: 'expense', type: 'expense', amountCentavos: 100, category: 'Food', date: '2026-11-12', paymentMethod: 'Cash', note: null, walletId: 'cash' }, { id: 'income', type: 'income', amountCentavos: 500, category: 'Pay', date: '2026-11-12', paymentMethod: 'Not specified', note: 'General', walletId: null }],
    balance_changes: [{ id: 'opening', walletId: 'cash', kind: 'opening', deltaCentavos: 10000, date: '2026-11-01', reason: 'Starting balance', targetCentavos: null, createdAt: stamp }, { id: 'bank-opening', walletId: 'bank', kind: 'opening', deltaCentavos: -50, date: '2026-11-01', reason: 'Starting balance', targetCentavos: null, createdAt: stamp }, { id: 'adjust', walletId: 'cash', kind: 'adjustment', deltaCentavos: 20, date: '2026-11-02', reason: 'Correction', targetCentavos: 10020, createdAt: stamp }],
    transfers: [{ id: 'transfer', fromWalletId: 'cash', toWalletId: 'bank', amountCentavos: 30, date: '2026-11-12', note: '', createdAt: stamp }],
    monthly_limits: [{ month: '2026-11', limitCentavos: 5000 }],
    category_allocations: [{ month: '2026-11', category: 'Food', limitCentavos: 2000 }],
    budget_periods: [],
    savings_goals: [{ id: 'goal', title: 'Emergency', targetCentavos: 10000, deadline: null }],
    savings_contributions: [{ id: 'saving', goalId: 'goal', amountCentavos: 300, date: '2026-11-12', note: '' }],
  },
};
fixture.tables.activity_order = [
  ['change','opening'],['change','bank-opening'],['change','adjust'],['transaction','expense'],['transaction','income'],['transfer','transfer']
].map(([recordType,recordId], index) => ({ sequence:index+1,recordType,recordId }));
fixture.tables = Object.fromEntries(Object.keys(backupColumns).filter(table => !['removed_monthly_limits', 'spending_limits', 'quick_adds', 'no_spend_days', 'earned_patches', 'payday', 'bills', 'bill_months', 'low_amounts', 'day_amounts'].includes(table)).map(table => [table, fixture.tables[table]]));
const clone = value => JSON.parse(JSON.stringify(value));
const isoTransfer = clone(fixture);
isoTransfer.tables.transfers[0].createdAt = '2026-11-13T12:34:56.789Z';
assert.equal(validateBackup(isoTransfer).tables.transfers[0].createdAt, '2026-11-13T12:34:56.789Z', 'Fee transfers retain canonical ISO timestamps');
const previousFormat = clone(fixture); delete previousFormat.tables.activity_order;
assert.equal(validateBackup(previousFormat).tables.activity_order.length, 6, 'Earlier unreleased nine-table backups receive deterministic order metadata');
// The normal storage API allows long notes and embedded NUL characters.
fixture.tables.transactions[1].note = 'a'.repeat(10001) + '\0🙂';
const migratedFixture = assignLegacyTransactionsToCash(fixture);
assert.equal(migratedFixture.tables.transactions[1].walletId, 'cash', 'Legacy unassigned transactions import into Cash');
assert.equal(migratedFixture.tables.transactions[0].createdAt, null, 'Older backups mark Activity time as unrecorded instead of guessing');
assert.deepEqual(parseBackup(JSON.stringify(fixture)), migratedFixture);
assert.equal(serializeBackup(fixture), JSON.stringify(migratedFixture));
const multibyte = clone(fixture);
multibyte.tables.transactions[0].note = '漢'.repeat(Math.floor(BACKUP_MAX_BYTES / 3));
const multibyteJson = JSON.stringify(multibyte);
assert(multibyteJson.length < BACKUP_MAX_BYTES, 'UTF-16 length alone misses this oversized UTF-8 file');
assert(Buffer.byteLength(multibyteJson, 'utf8') > BACKUP_MAX_BYTES);
assert.throws(() => serializeBackup(multibyte), /10 MB/);
assert.throws(() => parseBackup(multibyteJson), /10 MB/);
// Accept exactly the byte limit and reject one extra byte even when characters span multiple bytes.
const boundary = clone(migratedFixture);
boundary.tables.transactions[0].note = '漢🙂';
const padding = BACKUP_MAX_BYTES - Buffer.byteLength(serializeBackup(boundary), 'utf8');
boundary.tables.transactions[0].note += 'x'.repeat(padding);
const exactSize = serializeBackup(boundary);
assert.equal(Buffer.byteLength(exactSize, 'utf8'), BACKUP_MAX_BYTES);
assert.equal(parseBackup(exactSize).tables.transactions[0].note, boundary.tables.transactions[0].note);
assert.throws(() => parseBackup(exactSize + ' '), /10 MB/);
const unicode = clone(fixture);
unicode.tables.transactions[0].note = '漢🙂\ud800\0';
assert.deepEqual(parseBackup(serializeBackup(unicode)), assignLegacyTransactionsToCash(unicode));
const manyMonths = clone(fixture);
manyMonths.tables.monthly_limits = [];
manyMonths.tables.category_allocations = [];
for (let i = 0; i < 2000; i++) {
  const month = `${1000 + Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`;
  manyMonths.tables.monthly_limits.push({ month, limitCentavos: 100 });
  manyMonths.tables.category_allocations.push({ month, category: 'Food', limitCentavos: 50 }, { month, category: 'Other', limitCentavos: 50 });
}
assert.equal(validateBackup(manyMonths).tables.category_allocations.length, 4000);
manyMonths.tables.category_allocations.at(-1).limitCentavos = 51;
assert.throws(() => validateBackup(manyMonths), 'Accumulate every allocation in each month');
const copied = validateBackup(fixture);
copied.tables.wallets[0].name = 'Changed';
assert.equal(fixture.tables.wallets[0].name, 'Cash');
const badCases = [
  b => b.version = 3,
  b => b.tables.activity_order.pop(),
  b => b.tables.activity_order[0].sequence = 0,
  b => b.tables.activity_order[0].sequence = Number.MAX_SAFE_INTEGER + 1,
  b => b.tables.activity_order[1].sequence = b.tables.activity_order[0].sequence,
  b => b.tables.activity_order[0].recordId = 'deleted-id',
  b => b.tables.activity_order[0].recordType = 'wallet',
  b => b.tables.custom_choices[0].kind = 'payment',
  b => b.tables.custom_choices.push({ ...b.tables.custom_choices[0], id: 'duplicate-name' }),
  b => b.tables.evil = [],
  b => delete b.tables.transfers,
  b => b.tables.transactions[0].extra = 'SQL',
  b => b.tables.transactions[0].amountCentavos = '100',
  b => b.tables.transactions[0].amountCentavos = Number.MAX_SAFE_INTEGER + 1,
  b => b.tables.transactions[0].date = '2026-02-30',
  b => { b.version = 5; b.tables.removed_monthly_limits = []; b.tables.spending_limits = []; b.tables.transactions[0].createdAt = '2026-11-13 12:00:00'; },
  b => b.tables.transactions.push(clone(b.tables.transactions[0])),
  b => b.tables.transactions[0].walletId = 'missing',
  b => b.tables.wallets[1].nameKey = 'cash',
  b => Object.assign(b.tables.wallets[1], { name: 'Cash', nameKey: 'cash' }),
  b => b.tables.wallets[0].included = true,
  b => b.tables.balance_changes.push({ ...b.tables.balance_changes[0], id: 'duplicate-opening' }),
  b => b.tables.transfers[0].toWalletId = 'cash',
  b => b.tables.transfers[0].createdAt = '2026-11-13T12:00:00.000+00:00',
  b => b.tables.transfers[0].createdAt = '2026-02-30T12:00:00.000Z',
  b => b.tables.wallets[0].createdAt = '2026-11-13T12:00:00.000Z',
  b => b.tables.balance_changes[0].createdAt = '2026-11-13T12:00:00.000Z',
  b => b.tables.category_allocations[0].month = '2026-12',
  b => b.tables.category_allocations[0].category = 'Everything Else',
  b => b.tables.category_allocations[0].limitCentavos = 5001,
  b => b.tables.savings_contributions[0].goalId = 'missing',
  b => b.tables.savings_contributions.push({ ...b.tables.savings_contributions[0], id: 'overflow', amountCentavos: Number.MAX_SAFE_INTEGER }),
  b => b.tables.balance_changes[0].deltaCentavos = Number.MAX_SAFE_INTEGER,
  b => b.tables.transactions.push({ ...b.tables.transactions[1], id: 'overflow-income', amountCentavos: Number.MAX_SAFE_INTEGER }),
  b => b.tables.wallets[0].createdAt = '2026-11-13 25:00:00',
];
for (const change of badCases) { const bad = clone(fixture); change(bad); assert.throws(() => validateBackup(bad)); }
for (const damaged of ['{invalid', 'undefined', '', JSON.stringify(fixture).slice(0, -20)]) assert.throws(() => parseBackup(damaged), { message: 'This file is not a valid supported Bulsa financial backup.' }, 'A damaged file gets a plain message');
assert.throws(() => parseBackup(' '.repeat(10 * 1024 * 1024 + 1)), /10 MB/);
// Version 11: every older version still loads, and its new parts start empty with the starter chips.
const daily = ['quick_adds', 'no_spend_days', 'earned_patches', 'payday', 'bills', 'bill_months', 'low_amounts', 'day_amounts'];
function downgrade(version) {
  const old = clone(fixture); old.version = version;
  if (version === 1) { delete old.tables.budget_periods; for (const row of old.tables.savings_goals) delete row.deadline; }
  if (version >= 3) for (const row of old.tables.transactions) row.createdAt = null;
  if (version >= 4) old.tables.removed_monthly_limits = [];
  if (version >= 5) old.tables.spending_limits = [];
  if (version >= 6) for (const row of old.tables.custom_choices) row.icon = null;
  if (version >= 7) for (const row of old.tables.custom_choices) row.previousNames = null;
  return old;
}
for (let version = 1; version <= 7; version++) {
  const loaded = validateBackup(downgrade(version));
  assert.equal(loaded.version, 11);
  assert.deepEqual(loaded.tables.quick_adds.map(row => [row.name, row.nameKey, row.category, row.amountCentavos, row.position, row.confirmed]),
    [['Jeep', 'jeep', 'Transport', 1300, 0, 0], ['Kape', 'kape', 'Food', 4500, 1, 0], ['Lunch', 'lunch', 'Food', 12000, 2, 0]], `Version ${version} brings the starter chips back`);
  for (const table of daily.slice(1)) assert.deepEqual(loaded.tables[table], [], `Version ${version} starts ${table} empty`);
  assert.deepEqual(loaded.tables.savings_goals, [{ id: 'goal', title: 'Emergency', targetCentavos: 10000, deadline: null, kind: 'goal', brokenOn: null, plan: null, startedOn: null }]);
  assert.deepEqual(loaded.tables.savings_contributions, [{ ...fixture.tables.savings_contributions[0], week: null }]);
  assert.deepEqual(validateBackup(loaded), loaded, 'Loading twice changes nothing');
  for (const change of [
    ...daily.map(table => b => b.tables[table] = []),
    b => b.tables.savings_goals[0].kind = 'goal', b => b.tables.savings_goals[0].brokenOn = null,
    b => b.tables.savings_contributions[0].week = null, b => delete b.tables.savings_goals, b => b.tables.savings_contributions = {},
  ]) { const bad = downgrade(version); change(bad); assert.throws(() => validateBackup(bad), /not a valid/, `Version ${version} never had the new parts`); }
}
const current = assignLegacyTransactionsToCash(fixture);
Object.assign(current.tables, {
  quick_adds: [{ id: 'q1', name: 'Jeep', nameKey: 'jeep', category: 'Transport', amountCentavos: 1500, position: 0, confirmed: 1 }, { id: 'q2', name: 'Piso Wifi', nameKey: 'piso wifi', category: 'Removed category', amountCentavos: 500, position: 1, confirmed: 0 }],
  no_spend_days: [{ date: '2026-11-14', createdAt: '2026-11-14T10:00:00.000Z' }],
  earned_patches: [{ patchId: 'parol', earnedOn: '2026-12-08', sewnOn: null }, { patchId: 'streak-7', earnedOn: '2026-11-08', sewnOn: '2026-11-09' }],
  payday: [{ cadence: 'semimonthly', anchorDate: '2026-12-15', lowPerDayCentavos: 0, showLowFirst: 1 }],
  bills: [{ id: 'net', name: 'Internet', amountCentavos: 155000, category: 'Food', walletId: 'cash', dueDay: 31, remind: 1, startMonth: '2026-11', createdOn: '2026-11-02', endedOn: null },
    { id: 'old', name: 'Gym', amountCentavos: 100, category: 'Food', walletId: null, dueDay: 1, remind: 0, startMonth: '2026-11', createdOn: '2026-11-02', endedOn: '2026-11-03' }],
  bill_months: [{ billId: 'net', month: '2026-11', movedTo: '2026-12-02', status: 'paid', transactionId: 'expense' }, { billId: 'net', month: '2026-12', movedTo: null, status: 'skipped', transactionId: null }],
  low_amounts: [{ walletId: 'cash', amountCentavos: 0, warn: 1 }],
  day_amounts: [{ date: '2026-11-13', amountCentavos: 0 }, { date: '2026-11-14', amountCentavos: 2659 }],
});
current.tables.savings_goals.push({ id: 'ipon', title: 'Ipon', targetCentavos: 6890000, deadline: null, kind: 'ipon', brokenOn: null, plan: 'grows', startedOn: null }, { id: 'old-ipon', title: 'Ipon 2025', targetCentavos: 6890000, deadline: null, kind: 'ipon', brokenOn: '2025-12-31', plan: 'grows', startedOn: null });
current.tables.savings_contributions.push({ id: 'w1', goalId: 'ipon', amountCentavos: 5000, date: '2026-11-01', note: 'Week 1', week: 1 }, { id: 'w2', goalId: 'ipon', amountCentavos: 9000, date: '2026-11-08', note: 'Corrected', week: 2 }, { id: 'old-w1', goalId: 'old-ipon', amountCentavos: 5000, date: '2025-01-01', note: '', week: 1 });
assert.deepEqual(parseBackup(serializeBackup(current)), current, 'A version 11 file keeps every new record');
// A version 8 file is the same without bills and low amounts, and never knew the newer patch.
const noPlans = file => { for (const goal of file.tables.savings_goals) { delete goal.plan; delete goal.startedOn; } return file; };
{ // The ways to save the ipon. A version 10 file has only the one that grows by ₱50.
  const ten = noPlans(clone(current)); ten.version = 10; assert.deepEqual(validateBackup(ten), current);
  { const bad = clone(ten); bad.tables.savings_goals.find(row => row.id === 'ipon').targetCentavos = 104000; assert.throws(() => validateBackup(bad), /not a valid/); }
  { const bad = clone(current); bad.version = 10; assert.throws(() => validateBackup(bad), /not a valid/, 'Version 10 never had plans'); }
  const plan = (fields, week = 1) => { const file = clone(current); Object.assign(file.tables.savings_goals.find(row => row.id === 'ipon'), fields); for (const row of file.tables.savings_contributions) if (row.goalId === 'ipon' && week === null) row.week = null; return file; };
  for (const good of [plan({ plan: 'same', targetCentavos: 104000, startedOn: '2026-10-28' }), plan({ targetCentavos: 137800, startedOn: '2026-10-28' }), plan({ targetCentavos: 137800 }), plan({ plan: 'any', targetCentavos: 1, startedOn: '2026-12-30' }, null)]) assert.deepEqual(parseBackup(serializeBackup(good)), good);
  for (const bad of [plan({ plan: null }), plan({ plan: 'daily' }), plan({ plan: 'same', targetCentavos: 104000 }), plan({ plan: 'same', targetCentavos: 104001, startedOn: '2026-10-28' }), plan({ targetCentavos: 6890001 }), plan({ startedOn: '2026-02-30' }), plan({ plan: 'any', targetCentavos: 1 }, null), plan({ plan: 'any', targetCentavos: 1, startedOn: '2026-02-30' }, null),
    plan({ plan: 'any', targetCentavos: 2, startedOn: '2026-12-30' }, null), plan({ plan: 'any', targetCentavos: 1, startedOn: '2026-12-30' })]) assert.throws(() => validateBackup(bad), /not a valid|real calendar date/);
  for (const fields of [{ plan: 'any' }, { startedOn: '2026-12-30' }]) { const bad = clone(current); Object.assign(bad.tables.savings_goals.find(row => row.kind === 'goal'), fields); assert.throws(() => validateBackup(bad), /not a valid/, 'Only an ipon has a plan'); }
}
const eight = noPlans(clone(current)); eight.version = 8; for (const table of ['bills', 'bill_months', 'low_amounts', 'day_amounts']) delete eight.tables[table];
assert.deepEqual(validateBackup(eight), { ...current, tables: { ...current.tables, bills: [], bill_months: [], low_amounts: [], day_amounts: [] } });
// A version 9 file is the same without the amounts that finished days keep.
const nine = noPlans(clone(current)); nine.version = 9; delete nine.tables.day_amounts;
assert.deepEqual(validateBackup(nine), { ...current, tables: { ...current.tables, day_amounts: [] } });
{ const bad = clone(nine); bad.tables.day_amounts = []; assert.throws(() => validateBackup(bad), /not a valid/); }
{ const bad = clone(eight); bad.tables.bills = []; assert.throws(() => validateBackup(bad), /not a valid/); }
const row = (table, index, fields) => b => Object.assign(b.tables[table][index], fields);
const badDaily = [
  ...daily.map(table => b => delete b.tables[table]),
  ...daily.map(table => b => b.tables[table][0].extra = 1),
  b => delete b.tables.quick_adds[0].confirmed, b => delete b.tables.savings_goals[0].kind, b => delete b.tables.savings_contributions[0].week,
  row('quick_adds', 0, { name: ' ' }), row('quick_adds', 0, { name: ' Jeep' }), row('quick_adds', 0, { nameKey: 'other' }), row('quick_adds', 0, { category: '' }),
  row('quick_adds', 0, { name: 'x'.repeat(61), nameKey: 'x'.repeat(61) }), row('quick_adds', 0, { amountCentavos: 0 }), row('quick_adds', 0, { amountCentavos: 1.5 }), row('quick_adds', 0, { amountCentavos: '1300' }),
  row('quick_adds', 0, { position: -1 }), row('quick_adds', 0, { position: 1 }), row('quick_adds', 0, { position: 6 }), row('quick_adds', 0, { position: null }), row('quick_adds', 0, { confirmed: true }), row('quick_adds', 0, { confirmed: 2 }),
  row('quick_adds', 1, { id: 'q1' }), row('quick_adds', 1, { name: 'JEEP', nameKey: 'jeep' }),
  b => b.tables.quick_adds = Array.from({ length: 7 }, (_, position) => ({ id: `q${position}`, name: `n${position}`, nameKey: `n${position}`, category: 'Food', amountCentavos: 1, position, confirmed: 1 })),
  row('no_spend_days', 0, { date: '2026-02-30' }), row('no_spend_days', 0, { createdAt: stamp }), row('no_spend_days', 0, { createdAt: null }), b => b.tables.no_spend_days.push({ ...b.tables.no_spend_days[0] }),
  row('earned_patches', 0, { patchId: 'gold' }), row('earned_patches', 0, { patchId: 'streak-7' }), row('earned_patches', 0, { earnedOn: null }), row('earned_patches', 0, { earnedOn: 'today' }), row('earned_patches', 0, { sewnOn: '2026-13-01' }), row('earned_patches', 0, { sewnOn: '' }),
  row('payday', 0, { cadence: 'daily' }), row('payday', 0, { anchorDate: '2026-02-29' }), row('payday', 0, { anchorDate: null }), row('payday', 0, { lowPerDayCentavos: -1 }), row('payday', 0, { showLowFirst: false }), b => b.tables.payday.push({ ...b.tables.payday[0] }),
  row('bills', 0, { name: '' }), row('bills', 0, { name: 'x'.repeat(41) }), row('bills', 0, { amountCentavos: 0 }), row('bills', 0, { dueDay: 0 }), row('bills', 0, { dueDay: 32 }), row('bills', 0, { remind: true }), row('bills', 0, { startMonth: '2026-13' }),
  row('bills', 0, { walletId: 'missing' }), row('bills', 0, { createdOn: null }), row('bills', 1, { id: 'net' }), row('bills', 1, { endedOn: 'no' }),
  row('bill_months', 0, { billId: 'missing' }), row('bill_months', 0, { status: 'done' }), row('bill_months', 0, { transactionId: null }), row('bill_months', 0, { transactionId: 'income' }), row('bill_months', 0, { transactionId: 'missing' }), row('bill_months', 0, { movedTo: '2026-02-30' }), row('bill_months', 1, { month: '2026-11' }), row('bill_months', 1, { transactionId: 'expense' }),
  row('low_amounts', 0, { walletId: 'missing' }), row('low_amounts', 0, { amountCentavos: -1 }), row('low_amounts', 0, { warn: 2 }),
  row('day_amounts', 0, { date: '2026-11-31' }), row('day_amounts', 0, { date: '2026-11-14' }), row('day_amounts', 0, { amountCentavos: -1 }), row('day_amounts', 0, { amountCentavos: 1.5 }), row('day_amounts', 0, { amountCentavos: null }),
  row('savings_goals', 0, { kind: 'jar' }), row('savings_goals', 0, { kind: null }), row('savings_goals', 0, { brokenOn: 'yes' }), row('savings_goals', 1, { targetCentavos: 100 }), row('savings_goals', 2, { brokenOn: null }),
  row('savings_contributions', 0, { week: 1 }), row('savings_contributions', 2, { week: 1 }), ...[0, 53, 1.5, '3'].map(week => row('savings_contributions', 1, { week })),
];
for (const [index, change] of badDaily.entries()) { const bad = clone(current); change(bad); assert.throws(() => validateBackup(bad), undefined, `Bad daily row ${index}: ${change}`); }
console.log('Backup validation passed: strict schema, copies, dates, names, duplicates, references and safe totals.');

async function storageChecks() {
  let picked = { canceled: false, result: { size: 100, text: async () => JSON.stringify(fixture), delete: () => assert.fail('Never delete the selected original') } };
  let pickerCalls = 0;
  const pickerLoader = createLoader({
    expo: { requireOptionalNativeModule: () => null }, 'expo-file-system/legacy': {},
    'expo-file-system': { File: class { static async pickFileAsync(options) { pickerCalls++; assert.equal(options.multipleFiles, false); return picked; } }, Paths: {} },
    'expo-document-picker': { getDocumentAsync: () => assert.fail('Use the scoped FileSystem picker') },
    'expo-sharing': {},
    'react-native': { Platform: { OS: 'android' } },
  });
  const pick = pickerLoader('src/services/backup-files.ts').pickFinancialBackup;
  assert.deepEqual(await pick(), migratedFixture, 'Read and migrate the File returned by its own scoped native picker');
  picked = { canceled: true, result: null };
  assert.equal(await pick(), null);
  picked = { canceled: false, result: { size: BACKUP_MAX_BYTES + 1, text: () => assert.fail('Reject oversized file before reading it'), delete: () => assert.fail('Never delete the selected original') } };
  await assert.rejects(pick, /10 MB/);
  assert.equal(pickerCalls, 3);
  let exportFilesCreated = 0;
  const serviceLoader = createLoader({
    expo: { requireOptionalNativeModule: () => null }, 'expo-file-system/legacy': {},
    'expo-file-system': { File: class { constructor() { exportFilesCreated++; } }, Paths: { cache: 'test-cache' } },
    'expo-document-picker': {},
    'expo-sharing': { isAvailableAsync: async () => true },
    'react-native': { Platform: { OS: 'android' } },
  });
  await assert.rejects(() => serviceLoader('src/services/backup-files.ts').shareFinancialBackup(multibyte), /10 MB/);
  assert.equal(exportFilesCreated, 0, 'Oversized UTF-8 export is rejected before creating or writing a file');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'bulsa-backup-'));
  const connections = [];
  let failInsert = false;
  const loader = createLoader({ 'expo-sqlite': { openDatabaseAsync: async name => {
    assert(name.startsWith('test-'), 'Never open user databases');
    const db = new DatabaseSync(path.join(folder, name));
    connections.push(db);
    // Some Node releases (seen on 22.23) cut node:sqlite TEXT at the first NUL
    // on read. expo-sqlite reads the full length, so read TEXT as UTF-8 bytes.
    const all = (sql, args) => {
      if (!/^\s*SELECT/i.test(sql)) return db.prepare(sql).all(...args);
      const names = db.prepare(sql).columns().map(c => c.name);
      const wrapped = `SELECT ${names.map(n => `CASE WHEN typeof(q."${n}")='text' THEN CAST(q."${n}" AS BLOB) ELSE q."${n}" END AS "${n}"`).join(',')} FROM (${sql}) q`;
      return db.prepare(wrapped).all(...args).map(row => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v instanceof Uint8Array ? Buffer.from(v).toString('utf8') : v])));
    };
    return {
      execAsync: async sql => db.exec(sql),
      getFirstAsync: async (sql, ...args) => all(sql, args)[0] ?? null,
      getAllAsync: async (sql, ...args) => all(sql, args),
      runAsync: async (sql, ...args) => {
        if (failInsert && sql.startsWith('INSERT INTO savings_contributions')) throw Error('injected late insert failure');
        return db.prepare(sql).run(...args);
      },
      withTransactionAsync: async work => {
        db.exec('BEGIN');
        try { await work(); db.exec('COMMIT'); }
        catch (error) { db.exec('ROLLBACK'); throw error; }
      },
      closeAsync: async () => {},
    };
  } } });
  try {
    const name = 'test-backup.db';
    const db = await loader('src/storage/database.ts').openDatabase(name);
    const { createFinancialBackup, restoreFinancialBackup, financialSignature } = loader('src/storage/backup.ts');
    const { deriveBalances, monthlyTotalsByMonth } = loader('src/lib/ledger.ts');
    const { readLedger } = loader('src/storage/wallets.ts');
    const { setOpening, recordTransfer } = loader('src/storage/wallets.ts');
    const database = loader('src/storage/database.ts');
    const seedTransferLedger = async (name, prefix) => {
      await database.openDatabase(name);
      await setOpening('wallet-cash', 100000, name);
      await setOpening('wallet-gcash', 50000, name);
      await recordTransfer({ id: `${prefix}-fee-transfer`, fromWalletId: 'wallet-cash', toWalletId: 'wallet-gcash', amountCentavos: 10000, date: '2026-12-09', note: 'Fee transfer' }, name, undefined,
        { id: `${prefix}-fee`, type: 'expense', amountCentavos: 325, category: 'Transfer Fee', date: '2026-12-09', paymentMethod: 'Cash', note: 'Transfer fee', walletId: 'wallet-cash' });
      if (prefix === 'source') await recordTransfer({ id: 'source-free-transfer', fromWalletId: 'wallet-gcash', toWalletId: 'wallet-cash', amountCentavos: 5000, date: '2026-12-09', note: 'No fee' }, name);
    };
    const sourceName = 'test-transfer-source.db';
    const targetName = 'test-transfer-target.db';
    await seedTransferLedger(sourceName, 'source');
    await seedTransferLedger(targetName, 'target');
    const sourceBackup = await createFinancialBackup(sourceName);
    const targetBackup = await createFinancialBackup(targetName);
    let exportedJson='', shared=[];
    const exportLoader = createLoader({
      expo: { requireOptionalNativeModule: () => ({ chooseFile: async name => { assert.match(name, /^Bulsa-Backup-\d{2}-\d{2}-\d{4}\.json$/); return 'content://test/backup'; } }) },
      'expo-file-system/legacy': {}, 'expo-file-system': { File: class {
        constructor(parent, name) { this.uri = name ? `${parent}/${name}` : parent; this.size = 0; }
        create() {}
        async write(json) { exportedJson = json; this.size = Buffer.byteLength(json); }
        open() { return { writeBytes: async bytes => { exportedJson = Buffer.from(bytes).toString(); }, close() {} }; }
        async text() { return exportedJson; }
      }, FileMode: { Truncate: 'wt' }, Paths: { cache: 'test-cache' } },
      'expo-sharing': { isAvailableAsync: async () => true, shareAsync: async (...args) => { shared = args; } },
      'react-native': { Platform: { OS: 'android' } },
    });
    const backupFiles = exportLoader('src/services/backup-files.ts');
    assert.equal(await backupFiles.saveFinancialBackup(sourceBackup), true);
    assert.deepEqual(parseBackup(exportedJson), sourceBackup, 'Device export serializes canonical and legacy transfer timestamps');
    exportedJson='';
    await backupFiles.shareFinancialBackup(sourceBackup);
    assert.deepEqual(parseBackup(exportedJson), sourceBackup, 'Share export serializes canonical and legacy transfer timestamps');
    assert.match(shared[0], /^test-cache\/Bulsa-Backup-\d+\.json$/);
    assert.deepEqual(shared[1], { mimeType: 'application/json', dialogTitle: 'Save Bulsa Backup', UTI: 'public.json' });
    assert.equal(targetBackup.tables.transactions.filter(row => row.category === 'Transfer Fee').length, 1, 'Restore replaces a ledger that already has fee history');
    assert.equal(sourceBackup.version, 11, 'Exports use the current backup format');
    assert.equal(sourceBackup.tables.transfers.length, 2);
    assert.match(sourceBackup.tables.transfers.find(row => row.id === 'source-fee-transfer').createdAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    assert.match(sourceBackup.tables.transfers.find(row => row.id === 'source-free-transfer').createdAt, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    const sourceLedger = await readLedger(await database.openDatabase(sourceName));
    await restoreFinancialBackup(sourceBackup, financialSignature(targetBackup), () => true, targetName);
    const restoredBackup = await createFinancialBackup(targetName);
    const restoredLedger = await readLedger(await database.openDatabase(targetName));
    assert.deepEqual(restoredBackup.tables.transfers, sourceBackup.tables.transfers, 'Restore preserves both saved transfer timestamps verbatim');
    assert.deepEqual(restoredBackup.tables.transactions.filter(row => row.category === 'Transfer Fee'), sourceBackup.tables.transactions.filter(row => row.category === 'Transfer Fee'), 'Restore preserves the related fee transaction');
    assert.deepEqual(restoredBackup.tables.activity_order, sourceBackup.tables.activity_order, 'Restore preserves activity order');
    assert.deepEqual(deriveBalances(restoredLedger), deriveBalances(sourceLedger), 'Restore preserves wallet balances and Total Budget');
    assert.deepEqual([...monthlyTotalsByMonth(restoredLedger)], [...monthlyTotalsByMonth(sourceLedger)], 'Restore preserves monthly spending');
    let before = await createFinancialBackup(name);
    const read = () => createFinancialBackup(name);
    const signature = async () => financialSignature(await read());
    const beforeSignature = financialSignature(before);
    await assert.rejects(() => restoreFinancialBackup(fixture, beforeSignature, () => false, name), /Undo/);
    assert.equal(await signature(), beforeSignature);
    failInsert = true;
    await assert.rejects(() => restoreFinancialBackup(fixture, beforeSignature, () => true, name), /injected/);
    assert.equal(await signature(), beforeSignature, 'Late failure rolls back all deletions and previous inserts');
    failInsert = false;
    await restoreFinancialBackup(fixture, beforeSignature, () => true, name);
    assert.equal(await signature(), financialSignature(assignLegacyTransactionsToCash(fixture)), 'Legacy transactions are assigned to Cash on restore');
    const restoredBalances = deriveBalances(await readLedger(db));
    const restoredMonthly = [...monthlyTotalsByMonth(await readLedger(db))];
    await restoreFinancialBackup(await read(), await signature(), () => true, name);
    assert.deepEqual(deriveBalances(await readLedger(db)), restoredBalances, 'Every wallet and Total Budget remain identical after a full restore');
    assert.deepEqual([...monthlyTotalsByMonth(await readLedger(db))], restoredMonthly, 'All monthly income and expenses remain identical');
    before = await read();
    await db.runAsync('UPDATE custom_choices SET name=? WHERE id=?', 'Changed custom label', 'custom-income');
    await assert.rejects(() => restoreFinancialBackup(fixture, financialSignature(before), () => true, name), /changed/);
    await restoreFinancialBackup(fixture, await signature(), () => true, name);
    before = await read();
    await db.runAsync('UPDATE savings_goals SET title=? WHERE id=?', 'Changed', 'goal');
    await assert.rejects(() => restoreFinancialBackup(fixture, financialSignature(before), () => true, name), /changed/);
    before = await read();
    await db.runAsync('UPDATE monthly_limits SET limitCentavos=? WHERE month=?', 6000, '2026-11');
    await assert.rejects(() => restoreFinancialBackup(fixture, financialSignature(before), () => true, name), /changed/);
    const stable = await signature();
    let gateCalls = 0;
    await assert.rejects(() => restoreFinancialBackup(fixture, stable, () => ++gateCalls === 1, name), /Undo changed/);
    assert.equal(await signature(), stable, 'An Undo started during restore rolls the transaction back');
    const invalid = clone(fixture); invalid.tables.transfers[0].toWalletId = 'missing';
    assert.throws(() => restoreFinancialBackup(invalid, stable, () => true, name));
    assert.equal(await signature(), stable);
    // Version 8: the new records are replaced as a set, survive a round trip and roll back with the rest.
    const older = await signature();
    failInsert = true;
    await assert.rejects(() => restoreFinancialBackup(current, older, () => true, name), /injected/);
    assert.equal(await signature(), older, 'A failed restore keeps the earlier chips, days, patches and payday');
    failInsert = false;
    await restoreFinancialBackup(current, older, () => true, name);
    assert.deepEqual((await read()).tables, current.tables, 'Every new table and column round trips');
    const reviewed = await signature();
    await db.runAsync("UPDATE earned_patches SET sewnOn='2026-12-09' WHERE patchId='parol'");
    await assert.rejects(() => restoreFinancialBackup(fixture, reviewed, () => true, name), /changed/, 'A new stitch makes the review stale');
    for (let version = 1; version <= 7; version++) {
      await restoreFinancialBackup(current, await signature(), () => true, name);
      await restoreFinancialBackup(downgrade(version), await signature(), () => true, name);
      const { tables } = await read();
      assert.deepEqual([tables.quick_adds.map(chip => chip.name), tables.no_spend_days, tables.earned_patches, tables.payday], [['Jeep', 'Kape', 'Lunch'], [], [], []], `Restoring version ${version} replaces the daily records`);
      assert(tables.savings_goals.every(goal => goal.kind === 'goal' && goal.brokenOn === null) && tables.savings_contributions.every(record => record.week === null));
    }
    for (const table of Object.keys(backupColumns)) assert((await read()).tables[table], `${table} included`);
    console.log('Backup SQLite passed: every table round trip, stale plans/savings, Undo gates and late-write rollback.');
  } finally {
    for (const db of connections) db.close();
    fs.rmSync(folder, { recursive: true, force: true });
  }
}
storageChecks().catch(error => { console.error(error); process.exitCode = 1; });
async function testDeviceExport() {
  const uri = 'content://test/doc/1';
  let selected = uri, stored = '', writes = 0, closed = 0, failWrite = false, damage = text => text;
  const picker = { chooseFile: async name => {
    assert.match(name, /^Bulsa-Backup-\d{2}-\d{2}-\d{4}\.json$/);
    return selected;
  }};
  const service = createLoader({
    expo: { requireOptionalNativeModule: () => picker },
    'expo-file-system': { File: class {
      constructor(path) { assert.equal(path,uri); }
      // Like Android: only 'wt' clears the file. Any other write keeps the old file's end.
      put(bytes, clear) { const text = Buffer.from(bytes).toString(); stored = clear ? text : text + stored.slice(text.length); writes++; }
      async write(json) { this.put(Buffer.from(json), false); }
      open(mode) { return { writeBytes: async bytes => { if (failWrite) throw Error('Disk full'); this.put(bytes, mode === 'wt'); }, close() { closed++; } }; }
      async text() { return damage(stored); }
    }, FileMode: { Truncate: 'wt' }},
    'expo-file-system/legacy': {}, 'expo-sharing': {}, 'react-native': {Platform:{OS:'android'}},
  })('src/services/backup-files.ts');
  selected=null;assert.equal(await service.saveFinancialBackup(fixture),false);assert.equal(writes,0);
  selected=uri;failWrite=true;await assert.rejects(service.saveFinancialBackup(fixture),/Disk full/);assert.equal(closed,1,'A failed write still closes the file');
  failWrite=false;assert.equal(await service.saveFinancialBackup(fixture),true);
  assert.deepEqual(parseBackup(stored),migratedFixture);
  stored='x'.repeat(stored.length*2);assert.equal(await service.saveFinancialBackup(fixture),true);
  assert.deepEqual(parseBackup(stored),migratedFixture,'Replacing a longer file leaves nothing of it behind');
  damage=text=>text.slice(0,-1);await assert.rejects(service.saveFinancialBackup(fixture),/Could not check the saved backup/,'A backup that reads back differently is not reported as saved');
  damage=()=>{throw Error('no read');};await assert.rejects(service.saveFinancialBackup(fixture),/Could not check the saved backup/);
}
testDeviceExport().catch(error=>{console.error(error);process.exitCode=1;});
