import { useMemo } from 'react';
import { threadIndex, type ThreadIndex } from '../lib/thread';
import type { SavingsContribution } from '../storage/savings';
import type { NoSpendDay } from '../types/daily';
import type { Ledger } from '../types/wallet';
import { noSpendResource } from './daily-store';
import { ledgerResource } from './ledger-store';
import { useSharedResource } from './shared-data';
import { savingsResource } from './use-savings';

// Worked out once per copy of the records and shared by every screen that shows the thread. A copy
// is a new object only when its records changed, so comparing the objects is enough.
let last: { ledger: Ledger; contributions: SavingsContribution[]; noSpend: NoSpendDay[]; index: ThreadIndex } | null = null;
function sharedIndex(ledger: Ledger, contributions: SavingsContribution[], noSpend: NoSpendDay[]) {
  if (last?.ledger !== ledger || last.contributions !== contributions || last.noSpend !== noSpend) {
    last = { ledger, contributions, noSpend, index: threadIndex(ledger, contributions, noSpend) };
  }
  return last.index;
}

/** The days with records, or null until the records, savings and no-spend days are read. */
export function useThreadIndex(): ThreadIndex | null {
  const { data: ledger } = useSharedResource(ledgerResource);
  const { data: savings } = useSharedResource(savingsResource);
  const { data: noSpend } = useSharedResource(noSpendResource);
  const contributions = savings?.contributions;
  return useMemo(() => ledger && contributions && noSpend ? sharedIndex(ledger, contributions, noSpend) : null, [ledger, contributions, noSpend]);
}
