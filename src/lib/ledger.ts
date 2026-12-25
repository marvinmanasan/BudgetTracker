import type { Ledger } from '../types/wallet';

function exact(value: number): bigint {
  if (!Number.isSafeInteger(value)) throw new Error('Money is outside the safe range.');
  return BigInt(value);
}

function safe(value: bigint): number {
  const number = Number(value);
  if (!Number.isSafeInteger(number)) throw new Error('The balance is too large for the supported range.');
  return number;
}

// Work from history rather than keeping a second mutable balance/total.
export function deriveBalances(data: Ledger) {
  const amounts = new Map(data.wallets.map(wallet => [wallet.id, 0n]));
  const configured = new Set(data.changes.filter(c => c.kind === 'opening').map(c => c.walletId));
  let general = 0n;
  const add = (id: string, value: bigint) => {
    if (!amounts.has(id)) throw new Error('A money record refers to a missing wallet.');
    amounts.set(id, amounts.get(id)! + value);
  };
  for (const change of data.changes) add(change.walletId, exact(change.deltaCentavos));
  for (const record of data.transactions) {
    const effect = exact(record.amountCentavos) * (record.type === 'income' ? 1n : -1n);
    if (record.walletId == null) general += effect;
    else add(record.walletId, effect);
  }
  for (const transfer of data.transfers) {
    add(transfer.fromWalletId, -exact(transfer.amountCentavos));
    add(transfer.toWalletId, exact(transfer.amountCentavos));
  }
  let total = general;
  const wallets = data.wallets.map(wallet => {
    const balance = amounts.get(wallet.id)!;
    if (wallet.included) total += balance;
    return { ...wallet, balanceCentavos: safe(balance), configured: configured.has(wallet.id) };
  });
  return { wallets, generalCentavos: safe(general), totalCentavos: safe(total) };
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
  let income = 0n, expenses = 0n;
  const monthPrefix = month + '-';
  for (const record of data.transactions) {
    if (!record.date.startsWith(monthPrefix)) continue;
    if (record.type === 'income') income += exact(record.amountCentavos);
    else expenses += exact(record.amountCentavos);
  }
  return { incomeCentavos: safe(income), expenseCentavos: safe(expenses) };
}

// Validate every month in one transaction-list pass, including historical months.
export function monthlyTotalsByMonth(data: Ledger) {
  const groups = new Map<string, { income: bigint; expenses: bigint }>();
  for (const record of data.transactions) {
    const month = record.date.slice(0, 7);
    const group = groups.get(month) ?? { income: 0n, expenses: 0n };
    if (record.type === 'income') group.income += exact(record.amountCentavos);
    else group.expenses += exact(record.amountCentavos);
    groups.set(month, group);
  }
  return new Map([...groups].map(([month, group]) => [month, {
    incomeCentavos: safe(group.income), expenseCentavos: safe(group.expenses),
  }]));
}
