import { getBills, getLowAmounts } from '../storage/bills';
import { getNoSpendDays } from '../storage/no-spend';
import { getEarnedPatches } from '../storage/patches';
import { getPaydayPlan } from '../storage/payday';
import { getQuickAdds, type QuickAddChip } from '../storage/quick-adds';
import type { Bills, LowAmount } from '../types/bill';
import type { EarnedPatch, NoSpendDay, PaydayPlan } from '../types/daily';
import { createSharedResource, type SharedResource } from './shared-store';

// The daily records, shared and preloaded (see shared-store.ts).
export const quickAddsResource = createSharedResource<QuickAddChip[]>(getQuickAdds, 'Could not read your quick adds.');
export const noSpendResource = createSharedResource<NoSpendDay[]>(getNoSpendDays, 'Could not read your no-spend days.');
/** null once read means no payday is set up. */
export const paydayResource = createSharedResource<PaydayPlan | null>(getPaydayPlan, 'Could not read your payday.');
export const patchesResource = createSharedResource<EarnedPatch[]>(getEarnedPatches, 'Could not read your patches.');
/** The bills and what happened to each month. */
export const billsResource = createSharedResource<Bills>(getBills, 'Could not read your bills.');
export const lowAmountsResource = createSharedResource<LowAmount[]>(getLowAmounts, 'Could not read your low amounts.');

// After a committed save: every screen shows the returned records at once, then they are checked
// against the database when the app is idle (within a second). Works for savingsResource too.
export function showSaved<T>(resource: SharedResource<T>, saved: T) {
  resource.put(saved);
  requestIdleCallback(() => { void resource.refreshIfStale(); }, { timeout: 1000 });
}
