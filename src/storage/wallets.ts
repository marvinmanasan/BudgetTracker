import type { SQLiteDatabase } from 'expo-sqlite';
import { deriveBalances, monthlyTotalsByMonth } from '../lib/ledger';
import { adjustmentPreview, balanceEffectsSignature } from '../lib/editing';
import { localDate, validateCentavos, validateDate, validateTransaction } from '../lib/validation';
import type { Ledger, Wallet, BalanceChange, Transfer, ActivityOrder } from '../types/wallet';
import type { Transaction } from '../types/transaction';
import { withDatabase } from './database';

// Internal reader: call inside the storage queue, never enqueue a nested operation.
export async function readLedger(db: SQLiteDatabase): Promise<Ledger> {
  const rows = await db.getAllAsync<Omit<Wallet, 'included' | 'hidden'> & { included: number; hidden: number }>('SELECT id,name,included,hidden FROM wallets ORDER BY rowid');
  const raw = await db.getAllAsync<Omit<Transaction, 'note'> & { note: string | null }>('SELECT id,type,amountCentavos,category,date,paymentMethod,note,walletId,createdAt FROM transactions ORDER BY date DESC,id DESC');
  const transactions = raw.map(row => {
    const record = {
      id: row.id, type: row.type, amountCentavos: row.amountCentavos, category: row.category, date: row.date,
      paymentMethod: row.paymentMethod, note: row.note ?? undefined, walletId: row.walletId ?? undefined, createdAt: row.createdAt,
    };
    validateTransaction(record);
    return record;
  });
  const changes = await db.getAllAsync<BalanceChange>('SELECT id,walletId,kind,deltaCentavos,date,reason,targetCentavos,createdAt FROM balance_changes ORDER BY rowid');
  const transfers = await db.getAllAsync<Transfer>('SELECT id,fromWalletId,toWalletId,amountCentavos,date,note,createdAt FROM transfers ORDER BY rowid');
  const activityOrder = await db.getAllAsync<ActivityOrder>(`SELECT sequence,recordType,recordId FROM activity_order o WHERE
    (recordType='transaction' AND EXISTS(SELECT 1 FROM transactions t WHERE t.id=o.recordId)) OR
    (recordType='transfer' AND EXISTS(SELECT 1 FROM transfers t WHERE t.id=o.recordId)) OR
    (recordType='change' AND EXISTS(SELECT 1 FROM balance_changes c WHERE c.id=o.recordId)) ORDER BY sequence`);
  const data: Ledger = { wallets: rows.map(w => ({ ...w, included: w.included === 1, hidden: w.hidden === 1 })), transactions, changes, transfers, activityOrder };
  checkLedger(data);
  return data;
}

// The checks every read makes: each balance, the total and each month stay in the safe range.
// A write that changes one known, validated row runs them on the snapshot it already read plus
// that row, inside the same transaction. Reading everything again would check the same figures.
export function checkLedger(data: Ledger): void {
  deriveBalances(data);
  monthlyTotalsByMonth(data);
}

export function getLedger(name = 'bulsa.db'): Promise<Ledger> {
  return withDatabase(name, readLedger);
}

export const duplicateWalletName = 'A wallet already uses this name.';

function walletName(name: string) {
  if (typeof name !== 'string') throw new Error('Enter a wallet name.');
  name = name.trim().normalize('NFC');
  const key = name.toLowerCase();
  if (!name || name.length > 60 || ['cash', 'general', 'not specified'].includes(key)) throw new Error('Use a unique wallet name of 1 to 60 characters. Cash is reserved for your default wallet.');
  return { name, key };
}

function validId(id: string) {
  if (typeof id !== 'string' || !id.trim()) throw new Error('A record ID is required.');
}

// Reuse only a snapshot read inside the same queued write transaction.
export function requireWalletInLedger(data: Ledger, id: string, allowHidden = false) {
  const wallet = deriveBalances(data).wallets.find(w => w.id === id);
  if (!wallet || !wallet.configured) throw new Error('Set this wallet’s starting balance first.');
  if (wallet.hidden && !allowHidden) throw new Error('Restore this wallet before using it for a new entry.');
  return wallet;
}

export function createWallet(input: { id: string; name: string; openingCentavos: number; included: boolean }, name = 'bulsa.db') {
  input = { ...input };
  return withDatabase(name, async db => {
    validId(input.id); validateCentavos(input.openingCentavos);
    if (typeof input.included !== 'boolean') throw new Error('Choose whether to include this wallet.');
    const label = walletName(input.name);
    if (await db.getFirstAsync('SELECT id FROM wallets WHERE nameKey=?', label.key)) throw new Error(duplicateWalletName);
    await db.runAsync('INSERT INTO wallets(id,name,nameKey,included,hidden) VALUES(?,?,?,?,0)', input.id, label.name, label.key, input.included ? 1 : 0);
    await insertOpening(db, input.id, input.openingCentavos);
    await readLedger(db);
  }, true);
}

// The Activity row a trigger adds for a new record (an Undo finds its old one), placed as a full read orders it.
export async function addActivityRow(db: SQLiteDatabase, data: Ledger, recordType: ActivityOrder['recordType'], recordId: string): Promise<Ledger> {
  const row = await db.getFirstAsync<ActivityOrder>('SELECT sequence,recordType,recordId FROM activity_order WHERE recordType=? AND recordId=?', recordType, recordId);
  return row ? { ...data, activityOrder: [...data.activityOrder ?? [], row].sort((a, b) => a.sequence - b.sequence) } : data;
}

async function insertOpening(db: SQLiteDatabase, id: string, amount: number): Promise<BalanceChange> {
  validateCentavos(amount);
  const change: BalanceChange = { id: 'opening-' + id, walletId: id, kind: 'opening', deltaCentavos: amount, date: localDate(), reason: 'Starting balance', targetCentavos: null };
  await db.runAsync("INSERT INTO balance_changes(id,walletId,kind,deltaCentavos,date,reason,targetCentavos) VALUES(?,?,'opening',?,?,?,NULL)", change.id, id, amount, change.date, change.reason);
  // SQLite sets the saved time.
  return { ...change, createdAt: (await db.getFirstAsync<{ createdAt: string }>('SELECT createdAt FROM balance_changes WHERE id=?', change.id))!.createdAt };
}

// Income may start a wallet at zero. Returns the snapshot, with that starting balance if one was added.
export async function ensureIncomeWalletConfigured(db: SQLiteDatabase, data: Ledger, id: string): Promise<Ledger> {
  const wallet = data.wallets.find(item => item.id === id);
  if (!wallet) throw new Error('Wallet not found.');
  if (wallet.hidden) throw new Error('Restore this wallet before using it for a new entry.');
  if (!data.changes.some(change => change.walletId === id && change.kind === 'opening')) {
    const change = await insertOpening(db, id, 0);
    data = await addActivityRow(db, { ...data, changes: [...data.changes, change] }, 'change', change.id);
  }
  requireWalletInLedger(data, id);
  return data;
}

export function setOpening(id: string, amount: number, name = 'bulsa.db') {
  return withDatabase(name, async db => {
    await insertOpening(db, id, amount);
    await readLedger(db);
  }, true);
}

export function renameWallet(id: string, value: string, name = 'bulsa.db') {
  return withDatabase(name, async db => {
    const current = await db.getFirstAsync<{ nameKey: string }>('SELECT nameKey FROM wallets WHERE id=?', id);
    if (!current) throw new Error('Wallet not found.');
    if (current.nameKey === 'cash') throw new Error('Cash is the default wallet and cannot be renamed.');
    const label = walletName(value);
    if (await db.getFirstAsync('SELECT id FROM wallets WHERE nameKey=? AND id<>?', label.key, id)) throw new Error(duplicateWalletName);
    const result = await db.runAsync('UPDATE wallets SET name=?,nameKey=?,updatedAt=CURRENT_TIMESTAMP WHERE id=?', label.name, label.key, id);
    if (!result.changes) throw new Error('Wallet not found.');
  }, true);
}

export function setWalletFlags(id: string, flags: { included?: boolean; hidden?: boolean }, name = 'bulsa.db') {
  flags = { ...flags };
  return withDatabase(name, async db => {
    const data = await readLedger(db);
    const current = data.wallets.find(w => w.id === id);
    if (!current) throw new Error('Wallet not found.');
    if ([flags.included, flags.hidden].some(v => v !== undefined && typeof v !== 'boolean')) throw new Error('Use true or false for wallet settings.');
    const next = { ...current, included: flags.included ?? current.included, hidden: flags.hidden ?? current.hidden };
    await db.runAsync('UPDATE wallets SET included=?,hidden=?,updatedAt=CURRENT_TIMESTAMP WHERE id=?', next.included ? 1 : 0, next.hidden ? 1 : 0, id);
    checkLedger({ ...data, wallets: data.wallets.map(wallet => wallet.id === id ? next : wallet) });
  }, true);
}

export function removeWallet(id: string, name = 'bulsa.db') {
  return withDatabase(name, async db => {
    const data = await readLedger(db);
    const target = data.wallets.find(w => w.id === id);
    if (!target) throw new Error('Wallet not found.');
    if (target.name.toLowerCase() === 'cash') throw new Error('Cash is the default wallet and cannot be deleted.');
    const used = data.changes.some(c => c.walletId === id) || data.transactions.some(t => t.walletId === id) || data.transfers.some(t => t.fromWalletId === id || t.toWalletId === id);
    if (used) throw new Error('This wallet has history. Hide it instead.');
    await db.runAsync('DELETE FROM low_amounts WHERE walletId=?', id);
    await db.runAsync('UPDATE bills SET walletId=NULL WHERE walletId=?', id);
    await db.runAsync('DELETE FROM wallets WHERE id=?', id);
  }, true);
}

export function recordTransfer(record: Transfer, name = 'bulsa.db', expectedSignature?: string, fee?: Transaction) {
  record = { ...record };
  return withDatabase(name, async db => {
    validId(record.id); validateDate(record.date); validateCentavos(record.amountCentavos, true);
    if (typeof record.note !== 'string') throw new Error('Note must be text.');
    if (record.fromWalletId === record.toWalletId) throw new Error('Choose two different wallets.');
    if (fee) {
      validId(fee.id); validateTransaction(fee);
      if (fee.type !== 'expense' || fee.category !== 'Transfer Fee' || fee.walletId !== record.fromWalletId || fee.date !== record.date) throw new Error('Transfer fee must be an expense from the source wallet on the transfer date.');
    }
    const data = await readLedger(db);
    if (expectedSignature !== undefined && JSON.stringify(data) !== expectedSignature) throw new Error('Your records changed. Refresh and review this transfer again.');
    const wallets = deriveBalances(data).wallets;
    const source = wallets.find(w => w.id === record.fromWalletId);
    const destination = wallets.find(w => w.id === record.toWalletId);
    if (!source?.configured || !destination?.configured) throw new Error('Set this wallet’s starting balance first.');
    if (source.hidden || destination.hidden) throw new Error('Restore this wallet before using it for a new entry.');
    if (BigInt(source.balanceCentavos) < BigInt(record.amountCentavos) + BigInt(fee?.amountCentavos ?? 0)) throw new Error('Not enough money in the source wallet for the transfer and fee.');
    const savedAt = fee ? new Date().toISOString() : undefined;
    if (fee) await db.runAsync('INSERT INTO transactions(id,type,amountCentavos,category,date,paymentMethod,note,walletId,createdAt) VALUES(?,?,?,?,?,?,?,?,?)', fee.id, fee.type, fee.amountCentavos, fee.category, fee.date, fee.paymentMethod, fee.note ?? null, fee.walletId!, savedAt!);
    if (savedAt) await db.runAsync('INSERT INTO transfers(id,fromWalletId,toWalletId,amountCentavos,date,note,createdAt) VALUES(?,?,?,?,?,?,?)', record.id, record.fromWalletId, record.toWalletId, record.amountCentavos, record.date, record.note, savedAt);
    else await db.runAsync('INSERT INTO transfers(id,fromWalletId,toWalletId,amountCentavos,date,note) VALUES(?,?,?,?,?,?)', record.id, record.fromWalletId, record.toWalletId, record.amountCentavos, record.date, record.note);
    checkLedger({ ...data, transactions: fee ? [...data.transactions, fee] : data.transactions, transfers: [...data.transfers, record] });
  }, true);
}

export function adjustWallet(input: { id: string; walletId: string; targetCentavos: number; reason: string; date: string; expectedBalanceCentavos?: number; expectedPreviewSignature?: string }, name = 'bulsa.db') {
  input = { ...input };
  return withDatabase(name, async db => {
    validId(input.id); validateDate(input.date); validateCentavos(input.targetCentavos);
    if (typeof input.reason !== 'string' || !input.reason.trim()) throw new Error('Enter a reason for this adjustment.');
    const data = await readLedger(db);
    const wallet = requireWalletInLedger(data, input.walletId, true);
    if (input.expectedPreviewSignature !== undefined && balanceEffectsSignature(adjustmentPreview(data, input.walletId, input.targetCentavos)) !== input.expectedPreviewSignature) throw new Error('Your balances changed. Refresh and review this adjustment again.');
    if (input.expectedBalanceCentavos !== undefined && input.expectedBalanceCentavos !== wallet.balanceCentavos) throw new Error('The balance changed. Review the latest balance before saving.');
    const delta = input.targetCentavos - wallet.balanceCentavos;
    validateCentavos(delta);
    if (!delta) return;
    await db.runAsync("INSERT INTO balance_changes(id,walletId,kind,deltaCentavos,date,reason,targetCentavos) VALUES(?,?,'adjustment',?,?,?,?)", input.id, input.walletId, delta, input.date, input.reason.trim(), input.targetCentavos);
    checkLedger({ ...data, changes: [...data.changes, { id: input.id, walletId: input.walletId, kind: 'adjustment', deltaCentavos: delta, date: input.date, reason: input.reason.trim(), targetCentavos: input.targetCentavos }] });
  }, true);
}
