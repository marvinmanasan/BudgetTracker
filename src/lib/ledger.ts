import type { Ledger } from '../types/wallet';
import { ExactSum } from './exact-sum';

function exact(value: number): number {
  if (!Number.isSafeInteger(value)) throw new Error('Money is outside the safe range.');
  return value;
}

function safe(sum: ExactSum): number {
  const total = sum.total();
  if (total === null) throw new Error('The balance is too large for the supported range.');
  return total;
}

// Work from history rather than keeping a second mutable balance/total.
export function deriveBalances(data: Ledger) {
  const amounts = new Map(data.wallets.map(wallet => [wallet.id, new ExactSum()]));
  const configured = new Set(data.changes.filter(c => c.kind === 'opening').map(c => c.walletId));
  const general = new ExactSum();
  const add = (id: string, value: number) => {
    const amount = amounts.get(id);
    if (!amount) throw new Error('A money record refers to a missing wallet.');
    amount.add(value);
  };
  for (const change of data.changes) add(change.walletId, exact(change.deltaCentavos));
  for (const record of data.transactions) {
    const effect = record.type === 'income' ? exact(record.amountCentavos) : -exact(record.amountCentavos);
    if (record.walletId == null) general.add(effect);
    else add(record.walletId, effect);
  }
  for (const transfer of data.transfers) {
    add(transfer.fromWalletId, -exact(transfer.amountCentavos));
    add(transfer.toWalletId, exact(transfer.amountCentavos));
  }
  const total = new ExactSum(), generalCentavos = safe(general);
  total.add(generalCentavos);
  const wallets = data.wallets.map(wallet => {
    const balanceCentavos = safe(amounts.get(wallet.id)!);
    if (wallet.included) total.add(balanceCentavos);
    return { ...wallet, balanceCentavos, configured: configured.has(wallet.id) };
  });
  return { wallets, generalCentavos, totalCentavos: safe(total) };
}

// Worked out once per copy of the records and shared by every screen and save showing it. The shared
// copy is a new object only when its records change, so a kept result is never old; the WeakMap lets
// an old copy and its result be freed.
const balancesByLedger = new WeakMap<Ledger, ReturnType<typeof deriveBalances>>();
export function sharedBalances(data: Ledger) {
  let result = balancesByLedger.get(data);
  if (!result) { result = deriveBalances(data); balancesByLedger.set(data, result); }
  return result;
}

export function monthlyTotals(data: Ledger, month: string) {
  const income = new ExactSum(), expenses = new ExactSum();
  const monthPrefix = month + '-';
  for (const record of data.transactions) {
    if (!record.date.startsWith(monthPrefix)) continue;
    (record.type === 'income' ? income : expenses).add(exact(record.amountCentavos));
  }
  return { incomeCentavos: safe(income), expenseCentavos: safe(expenses) };
}

// Validate every month in one transaction-list pass, including historical months.
export function monthlyTotalsByMonth(data: Ledger) {
  const groups = new Map<string, { income: ExactSum; expenses: ExactSum }>();
  for (const record of data.transactions) {
    const month = record.date.slice(0, 7);
    let group = groups.get(month);
    if (!group) { group = { income: new ExactSum(), expenses: new ExactSum() }; groups.set(month, group); }
    (record.type === 'income' ? group.income : group.expenses).add(exact(record.amountCentavos));
  }
  return new Map([...groups].map(([month, group]) => [month, {
    incomeCentavos: safe(group.income), expenseCentavos: safe(group.expenses),
  }]));
}
