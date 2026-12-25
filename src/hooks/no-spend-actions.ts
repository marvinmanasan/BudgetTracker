import { markNoSpendDay, unmarkNoSpendDay } from '../storage/no-spend';
import type { NoSpendDay } from '../types/daily';
import { noSpendResource, showSaved } from './daily-store';

// One at a time, wherever it was tapped: a second tap while the first one saves is ignored.
let saving = false;
async function keep(work: () => Promise<NoSpendDay[]>): Promise<boolean> {
  if (saving) return false;
  saving = true;
  try { showSaved(noSpendResource, await work()); return true; }
  finally { saving = false; }
}

/** Marks today or a past day as ₱0 and shows it at once. False when another tap is still saving. Throws when it could not be saved. */
export const markNoSpend = (date: string) => keep(() => markNoSpendDay(date));
/** Takes the ₱0 mark back. */
export const unmarkNoSpend = (date: string) => keep(() => unmarkNoSpendDay(date));
