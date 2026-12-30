import type { Bill, BillKey, BillMonth, Bills } from '../types/bill';
import type { PaydayPlan } from '../types/daily';
import type { Transaction } from '../types/transaction';
import type { TileHue } from '../constants/bulsa';
import type { SymbolName } from './category-icons';
import { monthDay, shortDay } from './day-names';
import { shiftMonth } from './display-date';
import { nextPayday, sahodCount } from './payday';
import { ordinal } from './pocket-finds';
import { limitWindow, shiftLimitDate } from './spending-limits';

export const BILL_NAME_MAX_LENGTH = 40;
export const MAX_BILLS = 100;
/** A bill with a reminder stands out from this many days before. */
export const REMIND_DAYS = 3;

/** The due date in a month. The 31st is Feb 28, then goes back to Mar 31. */
export function dueDate(dueDay: number, month: string): string {
  const wanted = `${month}-${String(dueDay).padStart(2, '0')}`, last = limitWindow('Monthly', month + '-01').endDate;
  return wanted < last ? wanted : last;
}

/** The first month a new bill is due: this one while its day has not passed. */
export const firstMonth = (dueDay: number, today: string) => dueDate(dueDay, today.slice(0, 7)) >= today ? today.slice(0, 7) : shiftMonth(today.slice(0, 7), 1);

/** "Next: Dec 31, Jan 31, Feb 28. A short month uses its last day." */
export function nextDatesText(dueDay: number, today: string): string {
  const first = firstMonth(dueDay, today);
  return `Next: ${[0, 1, 2].map(n => monthDay(dueDate(dueDay, shiftMonth(first, n)), true)).join(', ')}.${dueDay > 28 ? ' A short month uses its last day.' : ''}`;
}

export type BillState = 'due' | 'paid' | 'linked' | 'skipped';
export type DueBill = {
  key: string; bill: Bill; month: string; dueDate: string; moved: boolean; state: BillState;
  /** The expense that paid it. */
  payment: Transaction | null;
};
export const billKey = ({ billId, month }: BillKey) => `${billId}/${month}`;

const payments = (transactions: readonly Transaction[], months: readonly BillMonth[]) => {
  const wanted = new Set(months.map(row => row.transactionId).filter(Boolean)), found = new Map<string, Transaction>();
  if (wanted.size) for (const record of transactions) if (record.type === 'expense' && wanted.has(record.id)) found.set(record.id, record);
  return found;
};

// shiftMonth clamps at the last supported month. Stop even when a row is skipped.
function followingMonth(month: string): string | null {
  const next = shiftMonth(month, 1);
  return next > month ? next : null;
}

/**
 * Every bill of the months from..to, earliest due first. A month whose expense was deleted is due again,
 * and paid again after Undo. Deleted bills are left out.
 */
export function billsIn({ bills, months }: Bills, transactions: readonly Transaction[], from: string, to: string): DueBill[] {
  const rows = new Map(months.map(row => [billKey(row), row])), paid = payments(transactions, months), found: DueBill[] = [];
  for (const bill of bills) {
    if (bill.endedOn) continue;
    for (let month: string | null = from; month && month <= to; month = followingMonth(month)) {
      const key = billKey({ billId: bill.id, month }), row = rows.get(key), payment = row?.transactionId ? paid.get(row.transactionId) ?? null : null;
      const state: BillState = row?.status === 'skipped' ? 'skipped' : row?.status && payment ? row.status : 'due';
      if (month < bill.startMonth && state === 'due') continue;
      found.push({ key, bill, month, dueDate: row?.movedTo ?? dueDate(bill.dueDay, month), moved: !!row?.movedTo, state, payment });
    }
  }
  return found.sort((a, b) => a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : a.bill.name.localeCompare(b.bill.name));
}

function total(rows: readonly DueBill[]): number | bigint {
  const sum = rows.reduce((value, row) => value + row.bill.amountCentavos, 0);
  // Individual bills fit in safe centavos. Recompute from the originals if their sum does not.
  return Number.isSafeInteger(sum) ? sum : rows.reduce((value, row) => value + BigInt(row.bill.amountCentavos), 0n);
}

/**
 * What the Bills screen, Overview and Budgets show. An unpaid bill of last month stays; older ones do not pile up.
 * Without a payday, "before sahod" is the rest of this month. A bill due on payday itself is paid with that sahod.
 */
export function billsView(saved: Bills, transactions: readonly Transaction[], plan: PaydayPlan | null, today: string) {
  const month = today.slice(0, 7), sahod = plan && sahodCount(plan, today).payday;
  // A payday far away, or none: the end of this month.
  const horizon = sahod && sahod <= shiftLimitDate(today, 62) ? sahod : null;
  const until = horizon ?? limitWindow('Monthly', today).endDate, last = until.slice(0, 7) > month ? until.slice(0, 7) : month;
  const all = billsIn(saved, transactions, shiftMonth(month, -1), shiftMonth(last, 1));
  const due = all.filter(row => row.state === 'due');
  const beforePayday = (row: DueBill) => horizon ? row.dueDate < horizon : row.dueDate <= until;
  const before = due.filter(beforePayday);
  // Keep a new schedule reachable even when its first payment is outside this window.
  const upcoming = due.filter(row => row.month <= month || beforePayday(row) || row.month === row.bill.startMonth);
  const reminderEnd = shiftLimitDate(today, REMIND_DAYS);
  const soon = (row: DueBill) => row.bill.remind && row.dueDate <= reminderEnd;
  return {
    count: saved.bills.filter(bill => !bill.endedOn).length,
    /** The next payday, when bills are counted up to it. */
    sahod: horizon, until,
    before, beforeCentavos: total(before),
    upcoming,
    /** All before sahod, and later ones whose reminder has started. Overview shows the late and close ones of these. */
    overview: due.filter(row => beforePayday(row) || soon(row)),
    overdue: due.filter(row => row.dueDate < today),
    done: all.filter(row => row.state !== 'due' && (row.month === month || row.payment?.date.slice(0, 7) === month))
      .sort((a, b) => (b.payment?.date ?? b.dueDate).localeCompare(a.payment?.date ?? a.dueDate)),
  };
}
export type BillsView = ReturnType<typeof billsView>;

/** "Tomorrow", "Mon, Dec 28", or "Was due Mon, Dec 21". */
export function dueText(date: string, today: string): string {
  if (date < today) return `Was due ${shortDay(date, today)}`;
  if (date === today) return 'Today';
  return date === shiftLimitDate(today, 1) ? 'Tomorrow' : shortDay(date, today);
}
/** Late, or close with its reminder on: shown in the warning color. */
export const billStandsOut = ({ dueDate, bill }: DueBill, today: string) => dueDate < today || (bill.remind && dueDate <= shiftLimitDate(today, REMIND_DAYS));

/** The one line on Overview: bills that are late or close, or null. A bill without a reminder shows only when it is late. */
export function billReminder({ overview }: Pick<BillsView, 'overview'>, today: string): { rows: DueBill[]; title: string; centavos: number | bigint; late: boolean } | null {
  const rows = overview.filter(row => billStandsOut(row, today));
  if (!rows.length) return null;
  const late = rows.filter(row => row.dueDate < today).length, [first] = rows, when = dueText(first.dueDate, today);
  const title = rows.length > 1 ? late === rows.length ? `${late} bills are overdue` : late ? `${rows.length} bills to pay, ${late} overdue` : `${rows.length} bills due soon`
    : late ? `${first.bill.name} ${when.replace('Was', 'was')}` : `${first.bill.name} is due ${/^To(day|morrow)$/.test(when) ? when.toLowerCase() : when}`;
  return { rows, title, centavos: total(rows), late: late > 0 };
}

/** "Due tomorrow · every month on the 23rd" */
export function dueLine({ dueDate, bill }: DueBill, today: string): string {
  const text = dueText(dueDate, today);
  return `${text.startsWith('Was') ? text : `Due ${/^To(day|morrow)/.test(text) ? text.toLowerCase() : text}`} · every month on the ${ordinal(bill.dueDay)}`;
}

/** The four dates a bill can move to: a few days later, and payday when it is near. */
export function moveDates({ dueDate, bill, month }: DueBill, plan: PaydayPlan | null, today: string): string[] {
  const from = dueDate > today ? dueDate : today, sahod = plan && nextPayday(plan, shiftLimitDate(from, 1));
  const end = shiftLimitDate(nextBillDate(bill, month), -1);
  const days = [2, 5, 12].map(n => shiftLimitDate(from, n));
  const fourth = sahod && sahod < days[2] && !days.includes(sahod) ? sahod : shiftLimitDate(from, 8);
  return [...days, fourth].filter(date => date <= end || date <= shiftLimitDate(today, 5)).sort();
}

/** The next time this bill is due, after the month that is paid now. */
export const nextBillDate = (bill: Bill, month: string) => dueDate(bill.dueDay, shiftMonth(month, 1));

/** Expenses that may have paid this month: the same amount first, then the newest. Ones that paid a bill already are left out. */
export function linkChoices({ bill, dueDate }: DueBill, months: readonly BillMonth[], transactions: readonly Transaction[], today: string): Transaction[] {
  const used = new Set(months.map(row => row.transactionId)), from = shiftLimitDate(dueDate, -45);
  const same = (record: Transaction) => record.amountCentavos === bill.amountCentavos ? 2 : record.category === bill.category ? 1 : 0;
  return transactions.filter(record => record.type === 'expense' && record.date >= from && record.date <= today && !used.has(record.id))
    .sort((a, b) => same(b) - same(a) || b.date.localeCompare(a.date)).slice(0, 6);
}

/**
 * For the stars: the expenses that paid a bill, and what the bills listed on a day take out of a limit's window.
 * A paid month counts what was really paid, a skipped one nothing. Bills added later leave earlier days as they were.
 */
export function billsInWindow({ bills, months }: Bills, transactions: readonly Transaction[]) {
  const rows = new Map(months.map(row => [billKey(row), row])), paid = payments(transactions, months);
  const paying: ReadonlySet<string> = new Set(paid.keys());
  // One thread snapshot visits many days in the same limit window. Only a bill starting
  // or ending changes that window's total. Keep the inclusive range valid in either direction.
  let last: { startDate: string; endDate: string; from: string; through: string; sum: number } | undefined;
  return {
    paying,
    centavosOn(day: string, startDate: string, endDate: string): number {
      if (!bills.length) return 0;
      if (last && last.startDate === startDate && last.endDate === endDate && day >= last.from && day <= last.through) return last.sum;
      let sum = 0, from = startDate, through = endDate;
      for (const bill of bills) {
        if (bill.createdOn > day) {
          if (bill.createdOn <= through) through = shiftLimitDate(bill.createdOn, -1);
          continue;
        }
        if (bill.endedOn && bill.endedOn <= day) {
          if (bill.endedOn > from) from = bill.endedOn;
          continue;
        }
        if (bill.createdOn > from) from = bill.createdOn;
        if (bill.endedOn && bill.endedOn <= through) through = shiftLimitDate(bill.endedOn, -1);
        // A moved bill can leave its own month.
        for (let month: string | null = shiftMonth(startDate.slice(0, 7), -1); month && month <= endDate.slice(0, 7); month = followingMonth(month)) {
          const row = rows.get(billKey({ billId: bill.id, month })), payment = row?.transactionId ? paid.get(row.transactionId) : undefined;
          const date = payment?.date ?? row?.movedTo ?? dueDate(bill.dueDay, month);
          if (row?.status === 'skipped' || date < startDate || date > endDate || (!payment && month < bill.startMonth)) continue;
          sum += payment?.amountCentavos ?? bill.amountCentavos;
        }
      }
      last = { startDate, endDate, from, through, sum };
      return sum;
    },
  };
}

const sym = (ios: string, android: string, hue: TileHue): SymbolName => ({ ios, android, web: android, hue });
// The first word that fits gives the picture. Any other bill shows its category.
const PICTURES: [RegExp, SymbolName][] = [
  [/\b(internet|wifi|wi-fi|fiber|fibr|pldt|converge|broadband)\b/, sym('wifi', 'wifi', 'blue')],
  [/\b(water|tubig|maynilad|nawasa)\b/, sym('drop', 'water_drop', 'teal')],
  [/\b(electric|electricity|kuryente|meralco|power)\b/, sym('bolt', 'bolt', 'gold')],
  [/\b(rent|renta|upa|house|bahay|condo|apartment|dorm|boarding)\b/, sym('house', 'home', 'orange')],
  [/\b(phone|mobile|postpaid|load|sim|globe|smart|dito)\b/, sym('iphone', 'smartphone', 'plum')],
  [/\b(tuition|school)\b/, sym('graduationcap', 'school', 'teal')],
];
export function billPicture(name: string, category: string, symbolFor: (category: string) => SymbolName, hueFor: (category: string) => TileHue): SymbolName {
  const text = name.toLowerCase(), found = PICTURES.find(([words]) => words.test(text));
  return found ? found[1] : { ...symbolFor(category), hue: hueFor(category) };
}
