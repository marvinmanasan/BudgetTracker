import type { SQLiteDatabase } from 'expo-sqlite';
import { assignLegacyTransactionsToCash, backupColumns, validateBackup, type BackupTable, type BackupTables, type FinancialBackup } from '../lib/backup';
import { withDatabase } from './database';

async function readBackup(db: SQLiteDatabase): Promise<FinancialBackup> {
  const tables = {} as BackupTables;
  for (const table of Object.keys(backupColumns) as BackupTable[]) {
    tables[table] = table === 'activity_order'
      ? await db.getAllAsync(`SELECT sequence,recordType,recordId FROM activity_order o WHERE
        (recordType='transaction' AND EXISTS(SELECT 1 FROM transactions t WHERE t.id=o.recordId)) OR
        (recordType='transfer' AND EXISTS(SELECT 1 FROM transfers t WHERE t.id=o.recordId)) OR
        (recordType='change' AND EXISTS(SELECT 1 FROM balance_changes c WHERE c.id=o.recordId)) ORDER BY sequence`)
      // A paid month whose expense was deleted is due again. Only a moved date is left to keep.
      : table === 'bill_months' ? await db.getAllAsync(`SELECT billId,month,movedTo,CASE WHEN keeps THEN status END AS status,CASE WHEN keeps THEN transactionId END AS transactionId FROM
        (SELECT *,rowid AS place,status='skipped' OR EXISTS(SELECT 1 FROM transactions t WHERE t.id=m.transactionId AND t.type='expense') AS keeps FROM bill_months m) WHERE keeps OR movedTo IS NOT NULL ORDER BY place`)
      : await db.getAllAsync(`SELECT ${backupColumns[table].join(',')} FROM ${table} ORDER BY rowid`);
  }
  return validateBackup({ format: 'bulsa-financial-backup', version: 10, createdAt: new Date().toISOString(), tables });
}

export function createFinancialBackup(name = 'bulsa.db') {
  return withDatabase(name, readBackup);
}

// Compare every financial row, including plans and savings, inside the same
// serialized transaction as replacement. The exported timestamp is not data.
export function financialSignature(backup: FinancialBackup) {
  return JSON.stringify(backup.tables);
}

export function restoreFinancialBackup(input: FinancialBackup, expectedSignature: string, canRestore: () => boolean, name = 'bulsa.db') {
  const backup = assignLegacyTransactionsToCash(input);
  return withDatabase(name, async db => {
    if (!canRestore()) throw new Error('Finish or dismiss the pending Undo before restoring.');
    if (financialSignature(await readBackup(db)) !== expectedSignature) throw new Error('Your records changed. Choose the backup again and review a fresh preview.');
    const deletionOrder: BackupTable[] = ['day_amounts', 'bill_months', 'bills', 'low_amounts', 'quick_adds', 'no_spend_days', 'earned_patches', 'payday', 'spending_limits', 'removed_monthly_limits', 'budget_periods', 'custom_choices', 'savings_contributions', 'category_allocations', 'transactions', 'transfers', 'balance_changes', 'savings_goals', 'monthly_limits', 'wallets', 'activity_order'];
    for (const table of deletionOrder) await db.runAsync(`DELETE FROM ${table}`);
    // All active order rows will be restored explicitly. Reset the private
    // AUTOINCREMENT high-water mark in the same transaction, including rollback.
    await db.runAsync("DELETE FROM sqlite_sequence WHERE name='activity_order'");
    const insertionOrder: BackupTable[] = ['spending_limits', 'removed_monthly_limits', 'budget_periods', 'activity_order', 'wallets', 'monthly_limits', 'savings_goals', 'balance_changes', 'transactions', 'transfers', 'category_allocations', 'savings_contributions', 'custom_choices', 'quick_adds', 'no_spend_days', 'earned_patches', 'payday', 'bills', 'bill_months', 'low_amounts', 'day_amounts'];
    for (const table of insertionOrder) {
      const columns = backupColumns[table];
      const rows = backup.tables[table];
      const values = `(${columns.map(() => '?').join(',')})`;
      // Many rows per statement, in the same order. Batches stay below SQLite's variable limit on mobile.
      const size = Math.floor(900 / columns.length);
      for (let offset = 0; offset < rows.length; offset += size) {
        const batch = rows.slice(offset, offset + size);
        await db.runAsync(`INSERT INTO ${table}(${columns.join(',')}) VALUES${batch.map(() => values).join(',')}`, ...batch.flatMap(row => columns.map(column => row[column])));
      }
    }
    if (!canRestore()) throw new Error('Undo changed during restore. Nothing was replaced.');
    const restored = await readBackup(db);
    if (financialSignature(restored) !== financialSignature(backup)) throw new Error('Backup verification failed. Nothing was replaced.');
  }, true);
}
