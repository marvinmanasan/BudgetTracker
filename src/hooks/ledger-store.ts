import { getLedger } from '../storage/wallets';
import type { Ledger } from '../types/wallet';
import { createSharedResource, refreshAllSharedData } from './shared-store';

// The whole ledger, shared and preloaded (see shared-store.ts).
export const ledgerResource = createSharedResource<Ledger>(getLedger, 'Could not read your records.');

// After a committed save: every screen shows the saved records at once, then the ledger is read
// from the database when the app is idle (within a second). Pass all after a delete or an Undo,
// to read the other copies (limits, savings) again too.
export function showSavedLedger(saved: Ledger, all = false) {
  ledgerResource.put(saved);
  requestIdleCallback(() => { void (all ? refreshAllSharedData() : ledgerResource.refreshIfStale()); }, { timeout: 1000 });
}
