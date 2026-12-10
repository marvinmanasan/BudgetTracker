import type { Ledger } from '../types/wallet';
import { deriveBalances } from './ledger';

export type AdjustmentMode = 'add' | 'subtract' | 'exact';
export type AdjustmentSplit = { walletId: string; amountCentavos: number };
export const staleTotalBudgetReview = 'Your records changed. Refresh and review the Total Budget again.';

export function adjustmentTarget(current: number, amount: number, mode: AdjustmentMode): number {
  if (!Number.isSafeInteger(current) || !Number.isSafeInteger(amount)) throw new Error('Enter an amount within the safe money range.');
  if (!['add', 'subtract', 'exact'].includes(mode)) throw new Error('Choose an adjustment option.');
  if (mode !== 'exact' && amount <= 0) throw new Error('Enter an amount above zero.');
  const result = mode === 'exact' ? BigInt(amount) : BigInt(current) + (mode === 'add' ? BigInt(amount) : -BigInt(amount));
  if (result > BigInt(Number.MAX_SAFE_INTEGER) || result < BigInt(-Number.MAX_SAFE_INTEGER)) throw new Error('The adjustment is outside the safe money range.');
  return Number(result);
}

export function totalBudgetPreview(data: Ledger, selection: string | readonly AdjustmentSplit[], targetCentavos: number) {
  if (!Number.isSafeInteger(targetCentavos)) throw new Error('Enter a supported Total Budget.');
  const before = deriveBalances(data);
  const delta = BigInt(targetCentavos) - BigInt(before.totalCentavos);
  const deltaCentavos = Number(delta);
  if (!Number.isSafeInteger(deltaCentavos)) throw new Error('The adjustment is outside the safe money range.');
  const magnitude = Math.abs(deltaCentavos);
  const splits = typeof selection === 'string' ? [{ walletId: selection, amountCentavos: magnitude }] : selection;
  if (!splits.length) throw new Error('Choose a wallet to adjust.');
  const wallets = new Map(before.wallets.map(wallet => [wallet.id, wallet]));
  const walletTargets = new Map<string, number>();
  let remaining = BigInt(magnitude);
  const adjustments = splits.map(({ walletId, amountCentavos }) => {
    const wallet = wallets.get(walletId);
    if (!wallet?.configured || !wallet.included) throw new Error('Choose included wallets with starting balances.');
    if (walletTargets.has(walletId)) throw new Error('Choose each wallet only once.');
    if (!Number.isSafeInteger(amountCentavos) || amountCentavos < 0 || (magnitude > 0 && amountCentavos === 0)) {
      throw new Error('Enter an amount above zero for each selected wallet.');
    }
    remaining -= BigInt(amountCentavos);
    const change = deltaCentavos < 0 ? -amountCentavos : amountCentavos;
    const target = Number(BigInt(wallet.balanceCentavos) + BigInt(change));
    if (!Number.isSafeInteger(target)) throw new Error('The adjustment is outside the safe money range.');
    walletTargets.set(walletId, target);
    return { walletId, deltaCentavos: change, targetCentavos: target };
  });
  if (remaining !== 0n) throw new Error('The wallet amounts must add up to the full adjustment.');
  return {
    before,
    after: {
      ...before,
      totalCentavos: targetCentavos,
      wallets: before.wallets.map(wallet => walletTargets.has(wallet.id)
        ? { ...wallet, balanceCentavos: walletTargets.get(wallet.id)! }
        : wallet),
    },
    adjustments,
    deltaCentavos,
    walletTargetCentavos: adjustments.length === 1 ? adjustments[0].targetCentavos : undefined,
    signature: JSON.stringify(data),
  };
}
