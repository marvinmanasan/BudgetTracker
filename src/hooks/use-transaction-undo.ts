import { useSyncExternalStore } from 'react';
import { createUndoController } from '../lib/transaction-undo';
import { deleteTransactionWithLedger, restoreTransaction } from '../storage/transactions';
import { showSavedLedger } from './ledger-store';

// One pending Undo survives navigation, but not closing the app. Never persisted
// as a second financial record or silently replaced by another deletion.
const controller = createUndoController({
  // After a delete or an Undo, balances change at once, then every shared copy is refreshed (limits, savings).
  remove: async (record, expectedPreviewSignature) => { const removed = await deleteTransactionWithLedger(record.id, 'bulsa.db', record, expectedPreviewSignature); showSavedLedger(removed.ledger, true); return removed.record; },
  restore: async record => { showSavedLedger(await restoreTransaction(record), true); },
});
export function useTransactionUndo() {
  return { ...useSyncExternalStore(controller.subscribe, controller.snapshot, controller.snapshot), ...controller };
}
