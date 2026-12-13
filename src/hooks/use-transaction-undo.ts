import { useSyncExternalStore } from 'react';
import { createUndoController } from '../lib/transaction-undo';
import { deleteTransaction, restoreTransaction } from '../storage/transactions';
import { refreshAllSharedData } from './shared-store';

// One pending Undo survives navigation, but not closing the app. Never persisted
// as a second financial record or silently replaced by another deletion.
const controller = createUndoController({
  // After a delete or an Undo, every screen's shared copy is refreshed (balances, limits, savings).
  remove: async (record, expectedPreviewSignature) => { const removed = await deleteTransaction(record.id, 'bulsa.db', record, expectedPreviewSignature); void refreshAllSharedData(); return removed; },
  restore: async record => { await restoreTransaction(record); void refreshAllSharedData(); },
});
export function useTransactionUndo() {
  return { ...useSyncExternalStore(controller.subscribe, controller.snapshot, controller.snapshot), ...controller };
}
