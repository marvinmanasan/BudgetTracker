import { useMemo } from 'react';
import { billsView, type BillsView } from '../lib/bills';
import type { Bills } from '../types/bill';
import type { PaydayPlan } from '../types/daily';
import type { Transaction } from '../types/transaction';
import { billsResource, dayAmountsResource, paydayResource, showSaved } from './daily-store';
import { ledgerResource } from './ledger-store';
import { useSharedResource } from './shared-data';
import { useCurrentDate } from './use-current-date';

// Overview, Budgets and the Bills screen show the same bills, so they are worked out once per copy of the records.
let last: { from: unknown[]; view: BillsView } | null = null;
function sharedView(saved: Bills, transactions: Transaction[], plan: PaydayPlan | null, today: string) {
  const from = [saved, transactions, plan, today];
  if (!last || last.from.some((value, at) => value !== from[at])) last = { from, view: billsView(saved, transactions, plan, today) };
  return last.view;
}

/** view is null until the bills, the records and the payday are read. */
export function useBills() {
  const today = useCurrentDate();
  const bills = useSharedResource(billsResource), ledger = useSharedResource(ledgerResource), payday = useSharedResource(paydayResource);
  const saved = bills.data, transactions = ledger.data?.transactions, plan = payday.data, ready = payday.loaded;
  const view = useMemo(() => saved && transactions && ready ? sharedView(saved, transactions, plan, today) : null, [saved, transactions, plan, ready, today]);
  return {
    today, saved, transactions, plan, view, wallets: ledger.data?.wallets ?? [],
    error: bills.error || ledger.error || payday.error, staleError: bills.staleError || ledger.staleError || payday.staleError,
    reload: () => { void bills.reload(); void ledger.reload(); void payday.reload(); },
  };
}

// One at a time, wherever it was tapped: a second tap while the first one saves is ignored.
let saving = false;
/** Saves a change of the bills and shows it at once. False when another one is still saving. Throws when it could not be saved. */
export async function keepBills(work: () => Promise<Bills>): Promise<boolean> {
  if (saving) return false;
  saving = true;
  try {
    const saved = await work();
    // First what finished days keep, so their stars never change on screen.
    await dayAmountsResource.refreshIfStale();
    showSaved(billsResource, saved);
    return true;
  }
  finally { saving = false; }
}
