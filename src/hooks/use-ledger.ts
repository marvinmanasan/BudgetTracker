import { useCallback, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useBulsaTheme } from './use-bulsa-theme';
import { orderWallets } from '../lib/wallet-order';
import { getLedger } from '../storage/wallets';
import { createSharedResource, useSharedResource } from './shared-data';
import { deriveBalances } from '../lib/ledger';
import { feedback } from '../services/feedback';
import type { Ledger } from '../types/wallet';

// The whole ledger, shared and preloaded (see shared-data.ts).
export const ledgerResource = createSharedResource<Ledger>(getLedger, 'Could not read your records.');

// Balances worked out once per ledger copy and shared by every screen showing it, instead of
// once per screen. The shared copy is a new object only when its records change, so a cached
// result is never stale; the WeakMap lets an old copy and its result be freed.
const balancesByLedger = new WeakMap<Ledger, ReturnType<typeof deriveBalances>>();
function sharedBalances(data: Ledger) {
  let result = balancesByLedger.get(data);
  if (!result) { result = deriveBalances(data); balancesByLedger.set(data, result); }
  return result;
}

export function useLedger() {
  const { preferences } = useBulsaTheme();
  const { data, loading, error, staleError, reload } = useSharedResource(ledgerResource);
  const ledgerBalances = useMemo(() => data ? sharedBalances(data) : null, [data]);
  const balances = useMemo(() => ledgerBalances && ({
    ...ledgerBalances, wallets: orderWallets(ledgerBalances.wallets, preferences.walletOrder),
  }), [ledgerBalances, preferences.walletOrder]);
  return { data, balances, error, staleError, loading, reload };
}

export function useSaveAction() {
  const pending = useRef(false);
  const focusVersion = useRef(0);
  const focused = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useFocusEffect(useCallback(() => {
    focused.current = true;
    focusVersion.current++;
    setBusy(pending.current);
    setError('');
    return () => { focused.current = false; focusVersion.current++; };
  }, []));
  async function run(work: () => Promise<void | boolean>) {
    if (pending.current || !focused.current) return false;
    const version = focusVersion.current;
    pending.current = true; setBusy(true); setError('');
    try { return await work() !== false && focused.current && version === focusVersion.current; }
    catch (cause) { feedback('error'); if (focused.current && version === focusVersion.current) setError(cause instanceof Error ? cause.message : 'Could not save. Your fields are still here.'); return false; }
    finally { pending.current = false; if (focused.current) setBusy(false); }
  }
  return { busy, error, run, clearError: () => setError('') };
}
