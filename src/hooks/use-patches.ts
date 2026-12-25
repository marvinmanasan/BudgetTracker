import { useCallback, useMemo, useRef, useState } from 'react';
import type { PatchFacts } from '../lib/patches';
import { feedback } from '../services/feedback';
import { sewPatch } from '../storage/patches';
import type { PatchId } from '../types/daily';
import { patchesResource, showSaved } from './daily-store';
import { ledgerResource } from './ledger-store';
import { sharedPatchFacts } from './patch-check';
import { useSharedResource } from './shared-data';
import { useCurrentDate } from './use-current-date';
import { monthlyLimitsResource } from './use-monthly-limit';
import { savingsResource } from './use-savings';
import { spendingLimitsResource } from './use-spending-limits';
import { useThreadIndex } from './use-thread';

/** Earned patches and sewing them. Light enough for a tab: it does not go through the records. */
export function useEarnedPatches() {
  const { data, error, reload } = useSharedResource(patchesResource);
  const busy = useRef(false);
  const [sewing, setSewing] = useState<PatchId | null>(null);
  const [sewError, setSewError] = useState('');
  // The stitches start with the tap; a tap while one is being saved is ignored.
  const sew = useCallback(async (id: PatchId) => {
    if (busy.current) return;
    busy.current = true;
    setSewing(id); setSewError('');
    try { showSaved(patchesResource, await sewPatch(id)); feedback('success'); }
    catch { feedback('error'); setSewError('Could not sew this patch. Try again.'); }
    finally { busy.current = false; setSewing(null); }
  }, []);
  return { earned: data, error, reload, sew, sewing, sewError };
}

/** What the patches that are not earned yet still need. null until every record is read. */
export function usePatchFacts(): { facts: PatchFacts | null; today: string } {
  const today = useCurrentDate();
  const ledger = useSharedResource(ledgerResource).data, savings = useSharedResource(savingsResource).data;
  const thread = useThreadIndex(), rules = useSharedResource(spendingLimitsResource).data;
  const monthlyLimits = useSharedResource(monthlyLimitsResource).data;
  const facts = useMemo(() => {
    if (!ledger || !savings || !thread || !rules || !monthlyLimits) return null;
    // Totals outside the safe range: the collection still opens, without its progress.
    try { return sharedPatchFacts({ ledger, savings, thread, rules, monthlyLimits, today }); } catch { return null; }
  }, [ledger, savings, thread, rules, monthlyLimits, today]);
  return { facts, today };
}
