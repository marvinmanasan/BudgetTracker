import type { SQLiteDatabase } from 'expo-sqlite';
import { previewReset, resetsEverything, type ResetDaily, type ResetSelection } from '../lib/selective-reset';
import { firstMonth } from '../lib/bills';
import { localDate } from '../lib/validation';
import { withDatabase } from './database';
import { keepPaidDays } from './day-amounts';
import { readNoSpendDays } from './no-spend';
import { readEarnedPatches } from './patches';
import { readLedger } from './wallets';

// Snapshot synchronously, before waiting for other queued storage work.
function copySelection(selection: ResetSelection): ResetSelection {
  return { ...selection, kinds: { ...selection?.kinds } };
}

async function readDaily(db: SQLiteDatabase): Promise<ResetDaily> {
  return { noSpendDays: await readNoSpendDays(db), patches: await readEarnedPatches(db) };
}

export function getResetPreview(selection: ResetSelection, name = 'bulsa.db') {
  selection = copySelection(selection);
  return withDatabase(name, async db => previewReset(await readLedger(db), selection, await readDaily(db)));
}

export function applyReset(selection: ResetSelection, expectedSignature: string, name = 'bulsa.db') {
  selection = copySelection(selection);
  return withDatabase(name, async db => {
    const data = await readLedger(db);
    const preview = previewReset(data, selection, await readDaily(db));
    // A review made from the ledger alone covers every money record. One made with the daily records
    // must match them too.
    if (typeof expectedSignature !== 'string' || !expectedSignature ||
        (expectedSignature !== preview.signature && expectedSignature !== previewReset(data, selection).signature)) {
      throw new Error('The data or reset choices changed. Review the latest reset preview before confirming.');
    }
    const groups = [
      ['transactions', preview.selectedIds.transactions],
      ['transfers', preview.selectedIds.transfers],
      ['balance_changes', preview.selectedIds.changes],
    ] as const;
    await keepPaidDays(db, preview.selectedIds.transactions, async () => {
      for (const [table, ids] of groups) {
        // Bound parameter batches stay below SQLite's variable limit on mobile.
        for (let offset = 0; offset < ids.length; offset += 200) {
          const batch = ids.slice(offset, offset + 200);
          await db.runAsync(`DELETE FROM ${table} WHERE id IN (${batch.map(() => '?').join(',')})`, ...batch);
        }
      }
    });
    if (resetsEverything(selection)) {
      await db.runAsync('DELETE FROM no_spend_days');
      await db.runAsync('DELETE FROM earned_patches');
      await db.runAsync('DELETE FROM day_amounts');
      // Bills stay, like the payday, and start again from their next date.
      await db.runAsync('DELETE FROM bill_months');
      const today = localDate();
      for (const bill of await db.getAllAsync<{ id: string; dueDay: number }>('SELECT id,dueDay FROM bills')) await db.runAsync('UPDATE bills SET startMonth=? WHERE id=?', firstMonth(bill.dueDay, today), bill.id);
    }
    await readLedger(db);
    return preview;
  }, true);
}
