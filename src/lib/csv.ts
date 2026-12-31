import type { Ledger } from '../types/wallet';
import { formatActivityTime } from './activity';

const HEAD = ['Date', 'Time', 'Type', 'Category', 'Note', 'Wallet', 'To wallet', 'Amount'];

// Quotes keep commas and line breaks inside one cell. A spreadsheet would run a text that starts like a
// formula, so that gets an apostrophe in front.
const text = (value: string) => `"${(/^[=+\-@\t\r]/.test(value) ? `'${value}` : value).replaceAll('"', '""')}"`;
/** Exact, without a peso sign or commas, so a spreadsheet can add it up. */
function amount(centavos: number): string {
  const digits = String(Math.abs(centavos)).padStart(3, '0');
  return `${centavos < 0 ? '-' : ''}${digits.slice(0, -2)}.${digits.slice(-2)}`;
}

/** Every record as a table for Excel or Google Sheets, oldest first. Expenses are negative; a transfer is what was moved. */
export function ledgerToCsv(data: Ledger): string {
  const wallet = new Map(data.wallets.map(item => [item.id, item.name]));
  const name = (id?: string | null) => (id && wallet.get(id)) || '';
  type Row = { date: string; createdAt?: string | null; cells: [type: string, category: string, note: string, from: string, to: string, centavos: number] };
  const rows: Row[] = [
    ...data.transactions.map((item): Row => ({ date: item.date, createdAt: item.createdAt, cells: [item.type === 'expense' ? 'Expense' : 'Income', item.category, item.note ?? '', name(item.walletId) || item.paymentMethod, '', item.type === 'expense' ? -item.amountCentavos : item.amountCentavos] })),
    ...data.transfers.map((item): Row => ({ date: item.date, createdAt: item.createdAt, cells: ['Transfer', '', item.note, name(item.fromWalletId), name(item.toWalletId), item.amountCentavos] })),
    ...data.changes.map((item): Row => ({ date: item.date, createdAt: item.createdAt, cells: [item.kind === 'opening' ? 'Starting Balance' : 'Adjustment', '', item.reason, name(item.walletId), '', item.deltaCentavos] })),
  ];
  rows.sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt ?? '').localeCompare(b.createdAt ?? ''));
  const lines = rows.map(({ date, createdAt, cells: [type, category, note, from, to, centavos] }) =>
    [date, text(formatActivityTime(createdAt) ?? ''), text(type), text(category), text(note), text(from), text(to), amount(centavos)].join(','));
  // The mark at the start tells Excel that the file has letters such as ñ.
  return `\uFEFF${[HEAD.join(','), ...lines].join('\r\n')}\r\n`;
}
