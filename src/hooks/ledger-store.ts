import { sharedBalances } from '../lib/ledger';
import { getLedger } from '../storage/wallets';
import type { Ledger } from '../types/wallet';
import { moneyMoved, type MoneyMoveKind } from './money-moved';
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

// After a confirmed new expense or income: the same, and the pocket plays its bill once.
export function showSavedEntry(saved: Ledger, kind: MoneyMoveKind) {
  const shown = ledgerResource.get().data;
  if (shown) moneyMoved(kind, sharedBalances(shown).totalCentavos, sharedBalances(saved).totalCentavos);
  showSavedLedger(saved);
}

// For a form that closes after its save: the closing slide starts first, and the saved records show
// one frame later. Drawing Overview again before the slide made Confirm feel stuck.
export function afterClosing(show: () => void) {
  requestAnimationFrame(() => { setTimeout(show, 0); });
}
