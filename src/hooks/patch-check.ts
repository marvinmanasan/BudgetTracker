import { AppState } from 'react-native';
import { newPatches, patchFacts, type PatchFacts, type PatchRecords } from '../lib/patches';
import { threadIndex, type ThreadIndex } from '../lib/thread';
import { localDate } from '../lib/validation';
import { dataVersion } from '../storage/data-version';
import { addEarnedPatches } from '../storage/patches';
import type { Savings } from '../storage/savings';
import type { NoSpendDay } from '../types/daily';
import type { Ledger } from '../types/wallet';
import { noSpendResource, patchesResource, showSaved } from './daily-store';
import { ledgerResource } from './ledger-store';
import { monthlyLimitsResource } from './use-monthly-limit';
import { savingsResource } from './use-savings';
import { spendingLimitsResource } from './use-spending-limits';

// Looks for newly earned patches after a save, quietly: once per new copy of the records, only
// when the phone is idle, and never while a quick add can still be undone. A new patch then lies
// loose in Budgets and in the collection. No message is shown.

/** Every copy the patches are worked out from. */
const sources = [ledgerResource, savingsResource, noSpendResource, spendingLimitsResource, monthlyLimitsResource] as const;

let thread: { from: readonly unknown[]; index: ThreadIndex } | null = null;
const sameItems = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((item, at) => item === b[at]);

/** The thread of these copies, worked out once for the patches and the month wrap. */
export function sharedThread(ledger: Ledger, savings: Savings, noSpend: NoSpendDay[]): ThreadIndex {
  const from = [ledger, savings, noSpend];
  if (!thread || !sameItems(thread.from, from)) thread = { from, index: threadIndex(ledger, savings.contributions, noSpend) };
  return thread.index;
}

let facts: { from: readonly unknown[]; result: PatchFacts } | null = null;
/** What the patches look at, worked out once per copy of the records and day. */
export function sharedPatchFacts({ ledger, savings, noSpend, rules, monthlyLimits, today }: Omit<PatchRecords, 'thread'> & { noSpend: NoSpendDay[] }): PatchFacts {
  const from = [ledger, savings, noSpend, rules, monthlyLimits, today];
  if (!facts || !sameItems(facts.from, from)) {
    facts = { from, result: patchFacts({ ledger, savings, rules, monthlyLimits, today, thread: sharedThread(ledger, savings, noSpend) }) };
  }
  return facts.result;
}

const SETTLE_MS = 1200; // after the copies were compared with the database (see showSaved)
const holds = new Set<{ until: number }>();
let started = false;
let timer: ReturnType<typeof setTimeout> | undefined, idle: number | undefined;
let running = false;
let checked = ''; // the database version and day that were looked at last

/** How long the check must still wait: 0 when nothing holds it, Infinity when only a release ends it. */
function heldFor(): number {
  const now = performance.now();
  let longest = 0;
  for (const hold of holds) {
    if (hold.until <= now) holds.delete(hold);
    else longest = Math.max(longest, hold.until - now);
  }
  return longest;
}

function cancel() {
  clearTimeout(timer);
  if (idle !== undefined) cancelIdleCallback(idle);
  timer = idle = undefined;
}

function plan(wait = SETTLE_MS) {
  if (!started) return;
  cancel();
  const held = heldFor();
  if (held === Infinity) return; // its release plans the check
  timer = setTimeout(() => {
    timer = undefined;
    if (heldFor()) return plan();
    idle = requestIdleCallback(() => { idle = undefined; void check(); });
  }, Math.max(wait, held));
}
const changed = () => plan();

/**
 * Call right before or after a save that shows Undo, with the time Undo stays (Infinity: until it
 * is released). Call the result as soon as Undo is used or closed; calling it again does nothing.
 */
export function holdPatchCheck(ms: number): () => void {
  const hold = { until: performance.now() + ms };
  holds.add(hold);
  plan();
  return () => { if (holds.delete(hold)) plan(); };
}

async function check() {
  if (running) return plan();
  const today = localDate(), before = `${dataVersion()}|${today}`;
  if (checked === before) return;
  running = true;
  try {
    // Restore and reset replace the copies one by one: only look when all of them are up to date.
    await Promise.all([...sources, patchesResource].map(resource => resource.refreshIfStale()));
    if (!started) return;
    if (heldFor() || `${dataVersion()}|${localDate()}` !== before) return plan();
    const [ledger, savings, noSpend, rules, monthlyLimits] = [ledgerResource.get().data, savingsResource.get().data, noSpendResource.get().data, spendingLimitsResource.get().data, monthlyLimitsResource.get().data];
    const earned = patchesResource.get().data;
    // A copy that could not be read: the next save or start looks again.
    if ([...sources, patchesResource].some(resource => resource.get().error) || !ledger || !savings || !noSpend || !rules || !monthlyLimits || !earned) return;
    const found = newPatches(sharedPatchFacts({ ledger, savings, noSpend, rules, monthlyLimits, today }), earned, today);
    if (found.length) showSaved(patchesResource, await addEarnedPatches(found.map(patch => patch.patchId), today));
    checked = found.length ? '' : before;
  } catch { /* Not saved: nothing is lost, the next look finds the same patches. */ }
  finally { running = false; }
}

/** Starts looking, once for the whole app. Returns the way to stop. */
export function startPatchCheck(): () => void {
  started = true;
  const stops = sources.map(resource => resource.subscribe(changed));
  // A new day can finish a month.
  const back = AppState.addEventListener('change', state => { if (state === 'active') plan(); });
  plan();
  return () => { started = false; cancel(); stops.forEach(stop => stop()); back.remove(); };
}
