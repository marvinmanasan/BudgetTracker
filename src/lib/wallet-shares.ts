import type { WalletBalance } from './quick-adds';
import { cashWalletId } from './wallet-order';

export type ShareTone = 'cash' | 'savings' | 'ewallet' | 'other';
export type Share = { id: string; name: string; percent: number; tone: ShareTone };

const MAX_NAMES = 3;

/**
 * How Total Budget is spread over the wallets, for the bar on the card. Only included wallets with
 * money count. Cash and the largest others are named, in wallet order; the rest are "Other".
 */
export function walletShares(wallets: readonly WalletBalance[]): Share[] {
  const counted = wallets.filter(wallet => wallet.included && wallet.balanceCentavos > 0);
  const cash = counted.find(wallet => wallet.id === cashWalletId);
  const largest = counted.filter(wallet => wallet !== cash).sort((a, b) => b.balanceCentavos - a.balanceCentavos).slice(0, MAX_NAMES - (cash ? 1 : 0));
  // By wallet order and not by size, so two wallets that pass each other keep their colors.
  const tones: ShareTone[] = ['savings', 'ewallet', 'cash'];
  const parts = counted.filter(wallet => wallet === cash || largest.includes(wallet))
    .map(wallet => ({ id: wallet.id, name: wallet.name, amount: wallet.balanceCentavos, tone: wallet === cash ? 'cash' as const : tones.shift()! }));
  const total = counted.reduce((sum, wallet) => sum + wallet.balanceCentavos, 0);
  const rest = counted.filter(wallet => !parts.some(part => part.id === wallet.id)).reduce((sum, wallet) => sum + wallet.balanceCentavos, 0);
  // The space keeps this id apart from every wallet's own.
  const pieces: (Omit<Share, 'percent'> & { amount: number })[] = rest > 0 ? [...parts, { id: 'the rest', name: 'Other', amount: rest, tone: 'other' }] : parts;
  // A small wallet still gets a piece that can be seen. The largest takes the difference.
  const shares = pieces.map(({ amount, ...piece }) => ({ ...piece, percent: Math.max(1, Math.round(amount / total * 100)) }));
  if (shares.length) shares.reduce((a, b) => b.percent > a.percent ? b : a).percent += 100 - shares.reduce((sum, share) => sum + share.percent, 0);
  return shares;
}
