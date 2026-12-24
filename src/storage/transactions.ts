import type { Transaction } from "../types/transaction";
import { validateTransaction } from "../lib/validation";
import { balanceEffectsSignature, deletionPreview, editPreview } from '../lib/editing';
import { withDatabase } from "./database";
import { checkLedger, ensureIncomeWalletConfigured, readLedger, requireWalletInLedger } from "./wallets";
export { validateTransaction } from "../lib/validation";

export async function saveTransaction(record: Transaction, databaseName = "bulsa.db"): Promise<void> {
  record = { ...record, createdAt: record.createdAt ?? new Date().toISOString() };
  validateTransaction(record);
  await withDatabase(databaseName, async db => {
    // One read of the records per save: the checks before and after the write share it.
    let data = await readLedger(db);
    if (record.walletId != null) {
      if (record.type === 'income') data = await ensureIncomeWalletConfigured(db, data, record.walletId);
      else if (requireWalletInLedger(data, record.walletId).balanceCentavos < record.amountCentavos) throw new Error('Not enough money in this wallet. Choose another wallet or lower the expense.');
    }
    await db.runAsync(
      "INSERT INTO transactions(id,type,amountCentavos,category,date,paymentMethod,note,walletId,createdAt) VALUES(?,?,?,?,?,?,?,?,?)",
      record.id, record.type, record.amountCentavos, record.category,
      record.date, record.paymentMethod, record.note ?? null, record.walletId ?? null, record.createdAt ?? null,
    );
    checkLedger({ ...data, transactions: [...data.transactions, record] });
  }, true);
}

export function getTransactions(databaseName = "bulsa.db"): Promise<Transaction[]> {
  return withDatabase(databaseName, async db => (await readLedger(db)).transactions);
}

export async function updateTransaction(record: Transaction, databaseName = "bulsa.db", expected?: Transaction, expectedPreviewSignature?: string): Promise<void> {
  record = { ...record };
  expected = expected ? { ...expected } : undefined;
  validateTransaction(record);
  await withDatabase(databaseName, async db => {
    const data = await readLedger(db);
    const old = data.transactions.find(r => r.id === record.id);
    if (!old) throw new Error("Transaction not found.");
    if (expected && (['id', 'type', 'amountCentavos', 'category', 'date', 'paymentMethod', 'note', 'walletId'] as const).some(key => (old[key] ?? null) !== (expected![key] ?? null))) throw new Error('This record changed. Reopen it before saving your edits.');
    if (expectedPreviewSignature !== undefined && balanceEffectsSignature(editPreview(data, record)) !== expectedPreviewSignature) throw new Error('Your balances changed. Refresh and review these edits again.');
    if (record.walletId != null) {
      const wallet = requireWalletInLedger(data, record.walletId, record.walletId === old.walletId);
      if (record.type === 'expense' && (old.type !== 'expense' || record.walletId !== old.walletId || record.amountCentavos > old.amountCentavos)) {
        const available = BigInt(wallet.balanceCentavos) + (old.walletId === record.walletId ? BigInt(old.amountCentavos) * (old.type === 'expense' ? 1n : -1n) : 0n);
        if (BigInt(record.amountCentavos) > available) throw new Error('Not enough money in this wallet. Choose another wallet or lower the expense.');
      }
    }
    await db.runAsync("UPDATE transactions SET type=?,amountCentavos=?,category=?,date=?,paymentMethod=?,note=?,walletId=? WHERE id=?",
      record.type, record.amountCentavos, record.category, record.date,
      record.paymentMethod, record.note ?? null, record.walletId ?? null, record.id);
    // Recalculate rather than replaying or rewriting transfers/corrections.
    checkLedger({ ...data, transactions: data.transactions.map(item => item.id === record.id ? record : item) });
  }, true);
}

export function deleteTransaction(id: string, databaseName = "bulsa.db", expected?: Transaction, expectedPreviewSignature?: string): Promise<Transaction> {
  expected = expected ? { ...expected } : undefined;
  return withDatabase(databaseName, async db => {
    const data = await readLedger(db);
    const old = data.transactions.find(t => t.id === id);
    if (!old) throw new Error("Transaction not found.");
    if (expected && (['id', 'type', 'amountCentavos', 'category', 'date', 'paymentMethod', 'note', 'walletId'] as const).some(key => (old[key] ?? null) !== (expected![key] ?? null))) throw new Error("This record changed. Reopen it before deleting.");
    if (expectedPreviewSignature !== undefined && balanceEffectsSignature(deletionPreview(data, id)) !== expectedPreviewSignature) throw new Error('Your balances changed. Refresh and review this deletion again.');
    const result = await db.runAsync("DELETE FROM transactions WHERE id=?", id);
    if (!result.changes) throw new Error("Transaction not found.");
    checkLedger({ ...data, transactions: data.transactions.filter(item => item.id !== id) });
    return old;
  }, true);
}

// Restore the original identity, including a historical hidden-wallet link.
// Duplicate IDs and missing/invalid wallets fail atomically, never duplicating money.
export async function restoreTransaction(record: Transaction, databaseName = 'bulsa.db'): Promise<void> {
  record = { ...record };
  await withDatabase(databaseName, async db => {
    const data = await readLedger(db);
    if (record.walletId == null) {
      // Undo snapshots can outlive a schema upgrade in a running app. Keep a
      // legacy unassigned entry recoverable by attaching it to Cash.
      const cash = data.wallets.find(wallet => wallet.name.toLowerCase() === 'cash');
      if (!cash) throw new Error('Cash wallet is unavailable. Reopen the app and try again.');
      record.walletId = cash.id;
    } else {
      requireWalletInLedger(data, record.walletId, true);
    }
    validateTransaction(record);
    await db.runAsync('INSERT INTO transactions(id,type,amountCentavos,category,date,paymentMethod,note,walletId,createdAt) VALUES(?,?,?,?,?,?,?,?,?)', record.id, record.type, record.amountCentavos, record.category, record.date, record.paymentMethod, record.note ?? null, record.walletId ?? null, record.createdAt ?? null);
    checkLedger({ ...data, transactions: [...data.transactions, record] });
  }, true);
}
