import { deriveBalances, monthlyTotalsByMonth } from './ledger';
import { validateBudgetPeriod, periodSpending } from './budget-periods';
import type { BudgetPeriod } from '../storage/budget-periods';
import { validateSpendingLimit, type SpendingLimit } from './spending-limits';
import { validateDate } from './validation';
import { legacyActivityOrder } from './activity';
import type { Ledger } from '../types/wallet';
import { isCategoryIcon } from './category-icons';
import { choiceKey, isPreviousNames } from './choices';
import { IPON_TARGET_CENTAVOS, IPON_WEEKS, isIponPlan, MAX_QUICK_ADD_NAME, MAX_QUICK_ADDS, STARTER_QUICK_ADDS } from './daily-records';
import { BILL_NAME_MAX_LENGTH } from './bills';
import { PATCH_IDS, PAYDAY_CADENCES } from '../types/daily';

export const BACKUP_MAX_BYTES = 10 * 1024 * 1024;
export const backupColumns = {
  custom_choices: ['id', 'kind', 'name', 'nameKey', 'icon', 'previousNames'],
  activity_order: ['sequence', 'recordType', 'recordId'],
  wallets: ['id', 'name', 'nameKey', 'included', 'hidden', 'createdAt', 'updatedAt'],
  transactions: ['id', 'type', 'amountCentavos', 'category', 'date', 'paymentMethod', 'note', 'walletId', 'createdAt'],
  balance_changes: ['id', 'walletId', 'kind', 'deltaCentavos', 'date', 'reason', 'targetCentavos', 'createdAt'],
  transfers: ['id', 'fromWalletId', 'toWalletId', 'amountCentavos', 'date', 'note', 'createdAt'],
  monthly_limits: ['month', 'limitCentavos'],
  spending_limits: ['id', 'cadence', 'startDate', 'endDate', 'limitCentavos', 'allocations'],
  removed_monthly_limits: ['month'],
  category_allocations: ['month', 'category', 'limitCentavos'],
  budget_periods: ['id', 'title', 'startDate', 'endDate', 'limitCentavos'],
  savings_goals: ['id', 'title', 'targetCentavos', 'deadline', 'kind', 'brokenOn', 'plan', 'startedOn'],
  savings_contributions: ['id', 'goalId', 'amountCentavos', 'date', 'note', 'week'],
  quick_adds: ['id', 'name', 'nameKey', 'category', 'amountCentavos', 'position', 'confirmed'],
  no_spend_days: ['date', 'createdAt'],
  earned_patches: ['patchId', 'earnedOn', 'sewnOn'],
  payday: ['cadence', 'anchorDate', 'lowPerDayCentavos', 'showLowFirst'],
  bills: ['id', 'name', 'amountCentavos', 'category', 'walletId', 'dueDay', 'remind', 'startMonth', 'createdOn', 'endedOn'],
  bill_months: ['billId', 'month', 'movedTo', 'status', 'transactionId'],
  low_amounts: ['walletId', 'amountCentavos', 'warn'],
  day_amounts: ['date', 'amountCentavos'],
} as const;
export type BackupTable = keyof typeof backupColumns;
export type BackupRow = Record<string, string | number | null>;
export type BackupTables = Record<BackupTable, BackupRow[]>;
export type FinancialBackup = { format: 'bulsa-financial-backup'; version: 11; createdAt: string; tables: BackupTables };

function fail(): never { throw new Error('This file is not a valid supported Bulsa financial backup.'); }
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail();
  return value as Record<string, unknown>;
}
function keys(value: Record<string, unknown>, expected: readonly string[]) {
  if (Object.keys(value).length !== expected.length || expected.some(key => !Object.hasOwn(value, key))) fail();
}
function text(value: unknown, required = true): asserts value is string {
  if (typeof value !== 'string' || (required && !value.trim())) fail();
}
function money(value: unknown, minimum = -Number.MAX_SAFE_INTEGER): asserts value is number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < minimum) fail();
}
function total(values: number[]) {
  const result = values.reduce((sum, value) => sum + BigInt(value), 0n);
  if (result > BigInt(Number.MAX_SAFE_INTEGER) || result < BigInt(-Number.MAX_SAFE_INTEGER)) fail();
  return result;
}

// Rows of an older backup, with the columns that did not exist yet.
function withNewColumns(rows: unknown, columns: BackupRow) {
  if (!Array.isArray(rows)) fail();
  return rows.map(value => {
    const row = object(value);
    if (Object.keys(columns).some(column => Object.hasOwn(row, column))) fail();
    return { ...row, ...columns };
  });
}

// True only for an exact ISO UTC timestamp with milliseconds, as Date.toISOString() writes it.
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
function isIsoUtc(stamp: string) {
  return ISO_UTC.test(stamp) && Number.isFinite(Date.parse(stamp)) && new Date(stamp).toISOString() === stamp;
}

// Strict allowlist: no SQL, arbitrary tables, implicit coercion or unknown versions.
// Return a fresh snapshot so callers cannot alter an approved file while queued.
export function validateBackup(value: unknown): FinancialBackup {
  const root = object(value);
  keys(root, ['format', 'version', 'createdAt', 'tables']);
  if (root.format !== 'bulsa-financial-backup' || ![1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].includes(root.version as number)) fail();
  text(root.createdAt);
  if (!isIsoUtc(root.createdAt)) fail();
  const version = root.version as number;
  const source = { ...object(root.tables) };
  if (version === 1) {
    if (Object.hasOwn(source, 'budget_periods')) fail();
    source.budget_periods = [];
    if (!Array.isArray(source.savings_goals)) fail();
    source.savings_goals = source.savings_goals.map(value => {
      const goal = object(value);
      keys(goal, ['id', 'title', 'targetCentavos']);
      return { ...goal, deadline: null };
    });
  }

  if (version < 3) {
    if (!Array.isArray(source.transactions)) fail();
    source.transactions = source.transactions.map(value => ({ ...object(value), createdAt: null }));
  }

  if (!Object.hasOwn(source, 'activity_order')) {
    // Unreleased earlier snapshots lacked saved-order metadata. Their exact
    // insertion chronology cannot be restored; recover the same stable fallback.
    if (![source.transactions, source.transfers, source.balance_changes].every(Array.isArray)) fail();
    source.activity_order = legacyActivityOrder({ transactions: source.transactions as { id: string }[], transfers: source.transfers as { id: string; createdAt?: string }[], changes: source.balance_changes as { id: string; createdAt?: string }[] });
  }
  if (version < 4) {
    if (Object.hasOwn(source, 'removed_monthly_limits')) fail();
    source.removed_monthly_limits = [];
  }
  if (version < 5) {
    if (Object.hasOwn(source, 'spending_limits')) fail();
    source.spending_limits = [];
  }
  if (version < 6) {
    // Version 6 added an optional icon to custom categories; older backups had none.
    if (!Array.isArray(source.custom_choices)) fail();
    source.custom_choices = source.custom_choices.map(value => {
      const choice = object(value);
      if (Object.hasOwn(choice, 'icon')) fail();
      return { ...choice, icon: null };
    });
  }
  if (version < 7) {
    // Version 7 added the earlier names of renamed categories.
    if (!Array.isArray(source.custom_choices)) fail();
    source.custom_choices = source.custom_choices.map(value => {
      const choice = object(value);
      if (Object.hasOwn(choice, 'previousNames')) fail();
      return { ...choice, previousNames: null };
    });
  }
  if (version < 8) {
    // Version 8 added the daily records. An older backup starts them empty, with the starter chips.
    for (const table of ['quick_adds', 'no_spend_days', 'earned_patches', 'payday']) {
      if (Object.hasOwn(source, table)) fail();
      source[table] = [];
    }
    source.quick_adds = STARTER_QUICK_ADDS.map(chip => ({ ...chip, nameKey: choiceKey(chip.name), confirmed: 0 }));
    source.savings_goals = withNewColumns(source.savings_goals, { kind: 'goal', brokenOn: null });
    source.savings_contributions = withNewColumns(source.savings_contributions, { week: null });
  }
  if (version < 9) {
    // Version 9 added bills and low wallet amounts.
    for (const table of ['bills', 'bill_months', 'low_amounts']) {
      if (Object.hasOwn(source, table)) fail();
      source[table] = [];
    }
  }
  if (version < 10) {
    // Version 10 added the amounts that finished days keep.
    if (Object.hasOwn(source, 'day_amounts')) fail();
    source.day_amounts = [];
  }
  if (version < 11) {
    // Version 11 added the ways to save the 52-week ipon. Before it, every ipon grew by ₱50.
    source.savings_goals = withNewColumns(source.savings_goals, { plan: null, startedOn: null }).map((goal: Record<string, unknown>) => {
      if (goal.kind !== 'ipon') return goal;
      if (goal.targetCentavos !== IPON_TARGET_CENTAVOS) fail();
      return { ...goal, plan: 'grows' };
    });
  }
  keys(source, Object.keys(backupColumns));
  const tables = {} as BackupTables;
  let count = 0;
  for (const table of Object.keys(backupColumns) as BackupTable[]) {
    const rows = source[table];
    if (!Array.isArray(rows) || rows.length > 50000 || (table !== 'activity_order' && (count += rows.length) > 50000)) fail();
    const unique = new Set<string>();
    tables[table] = rows.map(value => {
      const raw = object(value);
      keys(raw, backupColumns[table]);
      const row: BackupRow = {};
      for (const column of backupColumns[table]) {
        const value = raw[column];
        if ((column === 'deadline' || table === 'spending_limits' && column === 'endDate') && value === null) { /* no deadline */ }
        else if ((column === 'brokenOn' || column === 'sewnOn' || column === 'week' || column === 'plan' || column === 'startedOn') && value === null) { /* not broken, not sewn, no ipon week or plan */ }
        else if ((column === 'endedOn' || column === 'movedTo' || column === 'status' || column === 'transactionId') && value === null) { /* a bill still in use, or a month not moved or not done */ }
        else if (column === 'week' || column === 'dueDay') money(value, 1);
        else if (column === 'position') money(value, 0);
        else if (table === 'custom_choices' && column === 'icon') { if (value !== null && !isCategoryIcon(value)) fail(); }
        else if (table === 'custom_choices' && column === 'previousNames') { if (value !== null && !isPreviousNames(value)) fail(); }
        else if (table === 'activity_order' && column === 'sequence') money(value, 1);
        else if (column === 'included' || column === 'hidden' || column === 'confirmed' || column === 'showLowFirst' || column === 'remind' || column === 'warn') {
          if (value !== 0 && value !== 1) fail();
        } else if (column.endsWith('Centavos')) {
          if (column === 'targetCentavos' && table === 'balance_changes' && value === null) { /* opening */ }
          else money(value, column === 'deltaCentavos' || (column === 'targetCentavos' && table === 'balance_changes') ? -Number.MAX_SAFE_INTEGER : column === 'limitCentavos' || column === 'lowPerDayCentavos' || table === 'low_amounts' || table === 'day_amounts' ? 0 : 1);
        } else if ((column === 'note' || column === 'walletId' || (column === 'createdAt' && table === 'transactions')) && value === null) { /* legacy General, missing note or unrecorded saved time */ }
        else text(value, column !== 'note');
        row[column] = value as string | number | null;
      }
      if ('date' in row) validateDate(row.date as string);
      for (const column of ['deadline', 'brokenOn', 'earnedOn', 'sewnOn', 'anchorDate', 'createdOn', 'endedOn', 'movedTo', 'startedOn']) if (row[column] != null) validateDate(row[column] as string);
      if ('startMonth' in row) validateDate(`${row.startMonth}-01`);
      if ('month' in row && (typeof row.month !== 'string' || !/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(row.month))) fail();
      for (const column of ['createdAt', 'updatedAt']) {
        if (column in row) {
          const stamp = row[column] as string | null;
          if (table === 'transactions' && column === 'createdAt') {
            if (stamp !== null && !isIsoUtc(stamp)) fail();
          } else if (table === 'no_spend_days') {
            if (!isIsoUtc(stamp as string)) fail();
          } else if (table === 'transfers' && column === 'createdAt' && typeof stamp === 'string' && ISO_UTC.test(stamp)) {
            // Fee transfers save ISO UTC; older transfers keep the SQLite format below. Both stay verbatim.
            if (!isIsoUtc(stamp)) fail();
          } else {
            if (typeof stamp !== 'string' || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(stamp)) fail();
            validateDate(stamp.slice(0, 10));
            if (!/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(stamp.slice(11))) fail();
          }
        }
      }
      const key = table === 'activity_order' ? String(row.sequence) : table === 'category_allocations' ? JSON.stringify([row.month, row.category]) : table === 'bill_months' ? JSON.stringify([row.billId, row.month]) : String(row.id ?? row.month ?? row.patchId ?? row.date ?? row.walletId);
      if (unique.has(key)) fail();
      unique.add(key);
      return row;
    });
  }
  const expectedOrder = new Set([
    ...tables.transactions.map(row => `transaction-${row.id}`),
    ...tables.transfers.map(row => `transfer-${row.id}`),
    ...tables.balance_changes.map(row => `change-${row.id}`),
  ]);
  for (const row of tables.activity_order) {
    if (!['transaction', 'transfer', 'change'].includes(row.recordType as string) || !expectedOrder.delete(`${row.recordType}-${row.recordId}`)) fail();
  }
  if (expectedOrder.size) fail();
  // Relative order is the exported contract. Dense numbering avoids importing
  // an exhausted/poisoned counter and never changes financial values or dates.
  tables.activity_order.sort((a, b) => (a.sequence as number) - (b.sequence as number));
  tables.activity_order.forEach((row, index) => { row.sequence = index + 1; });
  const choiceNames = new Set<string>();
  for (const row of tables.custom_choices) {
    if (!['expense', 'income'].includes(row.kind as string)) fail();
    // Preserve stored historical labels and name keys exactly. New-choice rules
    // (including reserved names) apply at entry, not to an existing backup.
    const key = JSON.stringify([row.kind, row.nameKey]);
    if (choiceNames.has(key)) fail();
    choiceNames.add(key);
  }
  const walletIds = new Set(tables.wallets.map(row => row.id));
  const names = new Set<string>();
  for (const row of tables.wallets) {
    const name = row.name as string;
    const key = name.toLowerCase();
    if (name !== name.trim().normalize('NFC') || name.length > 60 || row.nameKey !== key || ['general', 'not specified'].includes(key) || names.has(key)) fail();
    names.add(key);
  }
  const openings = new Set<string>();
  for (const row of tables.balance_changes) {
    if (!walletIds.has(row.walletId) || !['opening', 'adjustment'].includes(row.kind as string)) fail();
    if (row.kind === 'opening') {
      if (row.targetCentavos !== null || openings.has(row.walletId as string)) fail();
      openings.add(row.walletId as string);
    } else if (row.targetCentavos === null) fail();
  }
  for (const row of tables.transactions) {
    if (!['income', 'expense'].includes(row.type as string) || (row.walletId !== null && !walletIds.has(row.walletId))) fail();
  }
  for (const row of tables.transfers) {
    if (row.fromWalletId === row.toWalletId || !openings.has(row.fromWalletId as string) || !openings.has(row.toWalletId as string)) fail();
  }
  for (const row of tables.balance_changes) if (row.kind === 'adjustment' && !openings.has(row.walletId as string)) fail();
  const months = new Map(tables.monthly_limits.map(row => [row.month, row.limitCentavos as number]));
  if (tables.removed_monthly_limits.some(row => months.has(row.month))) fail();
  const allocatedByMonth = new Map<string, bigint>();
  for (const row of tables.category_allocations) {
    if (!months.has(row.month) || (row.category as string).trim().toLowerCase() === 'everything else') fail();
    const month = row.month as string;
    const allocated = (allocatedByMonth.get(month) ?? 0n) + BigInt(row.limitCentavos as number);
    if (allocated > BigInt(Number.MAX_SAFE_INTEGER) || allocated > BigInt(months.get(month)!)) fail();
    allocatedByMonth.set(month, allocated);
  }
  const rules = tables.spending_limits as SpendingLimit[];
  rules.forEach(validateSpendingLimit);
  const periods = tables.budget_periods as BudgetPeriod[];
  const customWindows = [...periods, ...rules.filter(rule => rule.cadence === 'Custom')];
  const recurringWindows = rules.filter(rule => rule.cadence !== 'Custom');
  for (const group of [customWindows, recurringWindows]) {
    const sorted = group.sort((a, b) => a.startDate.localeCompare(b.startDate));
    if (sorted.some((row, index) => index > 0 && (sorted[index - 1].endDate ?? '9999-12-31') >= row.startDate)) fail();
  }
  const sortedPeriods = [...periods].sort((a, b) => a.startDate.localeCompare(b.startDate));
  for (let index = 0; index < sortedPeriods.length; index++) {
    validateBudgetPeriod(sortedPeriods[index]);
    if (index && sortedPeriods[index].startDate <= sortedPeriods[index - 1].endDate) fail();
  }
  const goals = new Map(tables.savings_goals.map(row => [row.id, row]));
  let runningIpons = 0;
  for (const row of tables.savings_goals) {
    if (row.kind !== 'goal' && row.kind !== 'ipon') fail();
    if (row.kind === 'goal' ? row.plan !== null || row.startedOn !== null
      : !isIponPlan(row as Parameters<typeof isIponPlan>[0]) || (row.brokenOn === null && ++runningIpons > 1)) fail();
  }
  const paidWeeks = new Set<string>();
  for (const row of tables.savings_contributions) {
    const goal = goals.get(row.goalId);
    if (!goal) fail();
    if (row.week === null) continue;
    const key = JSON.stringify([row.goalId, row.week]);
    if (goal.kind !== 'ipon' || goal.plan === 'any' || (row.week as number) > IPON_WEEKS || paidWeeks.has(key)) fail();
    paidWeeks.add(key);
  }
  total(tables.savings_contributions.map(row => row.amountCentavos as number));
  const chips = tables.quick_adds;
  if (chips.length > MAX_QUICK_ADDS || new Set(chips.map(row => row.nameKey)).size !== chips.length || new Set(chips.map(row => row.position)).size !== chips.length) fail();
  for (const row of chips) {
    const name = row.name as string;
    if (name !== name.trim().normalize('NFC') || name.length > MAX_QUICK_ADD_NAME || row.nameKey !== choiceKey(name) || (row.position as number) >= MAX_QUICK_ADDS) fail();
  }
  for (const row of tables.earned_patches) if (!(PATCH_IDS as readonly unknown[]).includes(row.patchId)) fail();
  if (tables.payday.length > 1 || tables.payday.some(row => !(PAYDAY_CADENCES as readonly unknown[]).includes(row.cadence))) fail();
  const billIds = new Set(tables.bills.map(row => row.id)), paying = new Set<unknown>();
  for (const row of tables.bills) if ((row.walletId !== null && !walletIds.has(row.walletId)) || (row.dueDay as number) > 31 || (row.name as string).length > BILL_NAME_MAX_LENGTH) fail();
  const expenses = new Set(tables.transactions.filter(row => row.type === 'expense').map(row => row.id));
  for (const { billId, status, movedTo, transactionId } of tables.bill_months) {
    if (!billIds.has(billId) || (status === null && movedTo === null) || (status !== null && !['paid', 'linked', 'skipped'].includes(status as string))) fail();
    if ((transactionId !== null) !== (status === 'paid' || status === 'linked')) fail();
    if (transactionId === null) continue;
    if (!expenses.has(transactionId) || paying.has(transactionId)) fail();
    paying.add(transactionId);
  }
  if (tables.low_amounts.some(row => !walletIds.has(row.walletId))) fail();
  const ledger: Ledger = {
    wallets: tables.wallets.map(row => ({ id: row.id as string, name: row.name as string, included: row.included === 1, hidden: row.hidden === 1 })),
    transactions: tables.transactions.map(row => ({ ...row, note: row.note ?? undefined, walletId: row.walletId ?? undefined })) as Ledger['transactions'],
    changes: tables.balance_changes as Ledger['changes'],
    transfers: tables.transfers as Ledger['transfers'],
  };
  deriveBalances(ledger);
  monthlyTotalsByMonth(ledger);
  for (const period of periods) periodSpending(ledger, period);
  return { format: 'bulsa-financial-backup', version: 11, createdAt: root.createdAt, tables };
}

// Read older backups that still contain unassigned transactions into the new
// Cash-only ledger. Their financial details and transaction ordering stay intact.
// Validate a fresh snapshot at each entry point and revalidate after any legacy conversion.
export function assignLegacyTransactionsToCash(input: unknown): FinancialBackup {
  const backup = validateBackup(input);
  if (!backup.tables.transactions.some(row => row.walletId === null)) return backup;
  const tables = Object.fromEntries(Object.entries(backup.tables).map(([name, rows]) => [name, rows.map(row => ({ ...row }))])) as BackupTables;
  let cash = tables.wallets.find(row => row.nameKey === 'cash');
  const stamp = backup.createdAt.slice(0, 19).replace('T', ' ');
  if (!cash) {
    let id = 'wallet-cash', suffix = 1;
    while (tables.wallets.some(row => row.id === id)) id = `wallet-cash-${suffix++}`;
    cash = { id, name: 'Cash', nameKey: 'cash', included: 1, hidden: 0, createdAt: stamp, updatedAt: stamp };
    tables.wallets.push(cash);
  }
  for (const row of tables.transactions) if (row.walletId === null) row.walletId = cash.id as string;
  return validateBackup({ ...backup, tables });
}

// Count the bytes written as UTF-8, including surrogate pairs/replacement
// characters. No native encoder or platform-specific API is required.
function checkBackupSize(json: string) {
  // Each UTF-16 unit needs at most three UTF-8 bytes. A surrogate pair needs four for two units.
  if (json.length * 3 <= BACKUP_MAX_BYTES) return;
  let bytes = 0;
  for (const character of json) {
    const code = character.codePointAt(0)!;
    bytes += code <= 0x7f ? 1 : code <= 0x7ff ? 2 : code <= 0xffff ? 3 : 4;
    if (bytes > BACKUP_MAX_BYTES) throw new Error('This backup exceeds the supported 10 MB size. Your records were not changed.');
  }
}

export function serializeBackup(backup: FinancialBackup) {
  const json = JSON.stringify(assignLegacyTransactionsToCash(backup));
  checkBackupSize(json);
  return json;
}

export function parseBackup(json: string) {
  checkBackupSize(json);
  let value: unknown;
  // A damaged or cut-off file: say so plainly instead of showing the parser's technical message.
  try { value = JSON.parse(json); } catch { fail(); }
  try { return assignLegacyTransactionsToCash(value); }
  catch (cause) { throw new Error(cause instanceof Error ? cause.message : 'Could not read this backup.'); }
}

// What the restore review lists. The helper tables are not records of their own.
export function backupCounts(backup: FinancialBackup) {
  return (Object.keys(backupColumns) as BackupTable[]).filter(table => table !== 'activity_order' && table !== 'removed_monthly_limits' && table !== 'bill_months' && table !== 'day_amounts')
    .map(table => ({ table, count: backup.tables[table].length }));
}
