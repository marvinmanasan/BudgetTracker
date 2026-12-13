import { useCallback, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useBulsaTheme } from './use-bulsa-theme';
import { orderWallets } from '../lib/wallet-order';
import { getLedger } from '../storage/wallets';
import { createSharedResource, useSharedResource } from './shared-data';
import { deriveBalances } from '../lib/ledger';
import type { Ledger } from '../types/wallet';

// The whole ledger, shared and preloaded (see shared-data.ts).
export const ledgerResource = createSharedResource<Ledger>(getLedger, 'Could not read your records.');

export function useLedger() {
  const { preferences } = useBulsaTheme();
  const { data, loading, error, staleError, reload } = useSharedResource(ledgerResource);
  const ledgerBalances = useMemo(() => data ? deriveBalances(data) : null, [data]);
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
    catch (cause) { if (focused.current && version === focusVersion.current) setError(cause instanceof Error ? cause.message : 'Could not save. Your fields are still here.'); return false; }
    finally { pending.current = false; if (focused.current) setBusy(false); }
  }
  return { busy, error, run, clearError: () => setError('') };
}
