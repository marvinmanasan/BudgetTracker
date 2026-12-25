/** What repeats every month. dueDay is 1 to 31; a short month uses its last day. */
export type Bill = {
  id: string; name: string; amountCentavos: number; category: string;
  /** The wallet that usually pays, or null for the one used last. */
  walletId: string | null;
  dueDay: number; remind: boolean;
  /** The first month it is due, YYYY-MM. */
  startMonth: string;
  createdOn: string;
  /** The day it was deleted. Its past months still count, so finished days keep their stars. */
  endedOn: string | null;
};
/** What happened to one month of a bill. A paid or linked month counts only while its expense exists. */
export type BillMonth = {
  billId: string; month: string;
  /** Its own due date for this month only. */
  movedTo: string | null;
  status: 'paid' | 'linked' | 'skipped' | null;
  transactionId: string | null;
};
export type Bills = { bills: Bill[]; months: BillMonth[] };
/** One month of one bill. */
export type BillKey = Pick<BillMonth, 'billId' | 'month'>;
/** A wallet's own low amount. It is kept while the warning is off. */
export type LowAmount = { walletId: string; amountCentavos: number; warn: boolean };
