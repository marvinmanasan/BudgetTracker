import { useMemo } from 'react';
import { sharedThreadIndex, type ThreadIndex } from '../lib/thread';
import { billsResource, noSpendResource } from './daily-store';
import { ledgerResource } from './ledger-store';
import { useSharedResource } from './shared-data';
import { budgetPeriodsResource } from './use-budget-periods';
import { monthlyLimitsResource } from './use-monthly-limit';
import { savingsResource } from './use-savings';
import { spendingLimitsResource } from './use-spending-limits';

/** Every copy the thread is worked out from. */
export const threadSources = [ledgerResource, savingsResource, noSpendResource, spendingLimitsResource, budgetPeriodsResource, monthlyLimitsResource, billsResource] as const;

/** The thread of the copies read last, or null until all of them are read. Worked out once for the patches and every screen. */
export function readThread(): ThreadIndex | null {
  const ledger = ledgerResource.get().data, contributions = savingsResource.get().data?.contributions, noSpend = noSpendResource.get().data;
  const rules = spendingLimitsResource.get().data, periods = budgetPeriodsResource.get().data, monthly = monthlyLimitsResource.get().data, bills = billsResource.get().data;
  return ledger && contributions && noSpend && rules && periods && monthly && bills ? sharedThreadIndex(ledger, contributions, noSpend, rules, periods, monthly, bills) : null;
}

/** The thread, or null until everything it needs is read. error is the first read that failed. */
export function useThread() {
  const reads = [useSharedResource(ledgerResource), useSharedResource(savingsResource), useSharedResource(noSpendResource), useSharedResource(spendingLimitsResource),
    useSharedResource(budgetPeriodsResource), useSharedResource(monthlyLimitsResource), useSharedResource(billsResource)] as const;
  const [{ data: ledger }, { data: savings }, { data: noSpend }, { data: rules }, { data: periods }, { data: monthly }, { data: bills }] = reads;
  const contributions = savings?.contributions;
  const index = useMemo(() => ledger && contributions && noSpend && rules && periods && monthly && bills ? sharedThreadIndex(ledger, contributions, noSpend, rules, periods, monthly, bills) : null,
    [ledger, contributions, noSpend, rules, periods, monthly, bills]);
  return {
    index, error: reads.find(read => read.error)?.error ?? '', staleError: reads.find(read => read.staleError)?.staleError ?? '',
    reload: () => { for (const read of reads) void read.reload(); },
  };
}

export const useThreadIndex = (): ThreadIndex | null => useThread().index;
