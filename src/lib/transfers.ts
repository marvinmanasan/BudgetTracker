import type { Ledger, Transfer } from '../types/wallet';
import type { Transaction } from '../types/transaction';
import { deriveBalances } from './ledger';
import { validateCentavos, validateDate, validateTransaction } from './validation';

export function transferPreview(data: Ledger, record: Transfer, fee?: Transaction) {
  validateCentavos(record.amountCentavos, true); validateDate(record.date);
  if (record.fromWalletId === record.toWalletId) throw new Error('Choose two different wallets.');
  if (fee) {
    validateTransaction(fee);
    if (fee.type !== 'expense' || fee.category !== 'Transfer Fee' || fee.walletId !== record.fromWalletId || fee.date !== record.date) throw new Error('Transfer fee must be an expense from the source wallet on the transfer date.');
  }
  const before = deriveBalances(data);
  const source = before.wallets.find(w => w.id === record.fromWalletId);
  const destination = before.wallets.find(w => w.id === record.toWalletId);
  if (!source?.configured || !destination?.configured || source.hidden || destination.hidden) throw new Error('Choose two visible wallets with starting balances.');
  if (BigInt(source.balanceCentavos) < BigInt(record.amountCentavos) + BigInt(fee?.amountCentavos ?? 0)) throw new Error('Not enough money in the source wallet for the transfer and fee.');
  return { before, after: deriveBalances({ ...data, transactions: fee ? [...data.transactions, fee] : data.transactions, transfers: [...data.transfers, record] }), signature: JSON.stringify(data) };
}
