import { useSyncExternalStore } from 'react';
import { formatCentavos } from '../lib/money';

// The hide-money switch, in its own small store: tapping the pocket redraws only the amounts that
// listen here, never the whole app (a settings change does that). It changes at once and is saved
// in the background.

/** Resolves when saved. False or an error means it was not saved. */
export type SaveHidden = (hidden: boolean) => Promise<boolean | void>;

export const HIDDEN_AMOUNT = '₱••••';
export const HIDDEN_LABEL = 'Amounts hidden';

// Hidden until the saved choice is known, so a real amount never flashes at start.
let hidden = true;
let saved = true; // the choice that is really stored
let save: SaveHidden | null = null;
let onSaveFailed: (() => void) | undefined;
let saving = false;
const listeners = new Set<() => void>();

function show(next: boolean) {
  if (hidden === next) return;
  hidden = next;
  listeners.forEach(listener => listener());
}

/** Call once the settings are read, before the first screen is drawn. Calling it again (after a restore) takes the new choice. */
export function startMoneyPrivacy(start: boolean, saver: SaveHidden, failed?: () => void) {
  save = saver;
  onSaveFailed = failed;
  // While a tap is being saved, that tap is newer than the settings that were read.
  if (saving) return;
  saved = start;
  show(start);
}

// One save at a time. Quick taps only change what is wanted; the last choice is saved next.
async function keep() {
  if (saving || !save) return;
  saving = true;
  while (hidden !== saved) {
    const wanted = hidden;
    let done = false;
    try { done = (await save(wanted)) !== false; } catch { /* treated as not saved */ }
    if (done) saved = wanted;
    else if (hidden === wanted) { show(saved); onSaveFailed?.(); }
  }
  saving = false;
}

export function setMoneyHidden(next: boolean) { show(next); void keep(); }
export function toggleMoneyHidden() { setMoneyHidden(!hidden); }
export const isMoneyHidden = () => hidden;

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export function useMoneyHidden(): boolean { return useSyncExternalStore(subscribe, isMoneyHidden, isMoneyHidden); }

/** An amount inside a sentence, such as "₱•••• spent of ₱••••". */
export function amountText(centavos: number, isHidden: boolean): string { return isHidden ? HIDDEN_AMOUNT : formatCentavos(centavos); }
