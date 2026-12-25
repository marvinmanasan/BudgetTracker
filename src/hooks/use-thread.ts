import { useMemo } from 'react';
import { sharedThreadIndex, type ThreadIndex } from '../lib/thread';
import { noSpendResource } from './daily-store';
import { ledgerResource } from './ledger-store';
import { useSharedResource } from './shared-data';
import { savingsResource } from './use-savings';

/** The days with records, or null until the records, savings and no-spend days are read. */
export function useThreadIndex(): ThreadIndex | null {
  const { data: ledger } = useSharedResource(ledgerResource);
  const { data: savings } = useSharedResource(savingsResource);
  const { data: noSpend } = useSharedResource(noSpendResource);
  const contributions = savings?.contributions;
  return useMemo(() => ledger && contributions && noSpend ? sharedThreadIndex(ledger, contributions, noSpend) : null, [ledger, contributions, noSpend]);
}
