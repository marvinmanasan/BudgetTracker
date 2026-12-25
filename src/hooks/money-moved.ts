import { useId, useLayoutEffect, useMemo, useSyncExternalStore } from 'react';

// "Money just moved": a save tells the pocket to play its bill and count its total, once.
// The save usually happens on a form, so the news waits until a screen with a pocket is shown.
// If the user lands on any other screen it is dropped, never played later.

/** back: a quick add was undone. The total counts back, and no bill moves. */
export type MoneyMoveKind = 'expense' | 'income' | 'back';
/** before and after are the Total Budget in centavos. */
export type MoneyMove = { id: number; kind: MoneyMoveKind; before: number; after: number };

const POCKET_SCREENS = ['/', '/wallets'];

let pending: MoneyMove | null = null;
let taken: { by: string; move: MoneyMove } | null = null;
let current = ''; // the screen on show
let landed = false; // a pocket screen was shown since the news arrived
let lastId = 0;
const listeners = new Set<() => void>();

function change(next: MoneyMove | null, by?: string) {
  if (pending === next) return;
  if (by && pending) taken = { by, move: pending };
  pending = next;
  listeners.forEach(listener => listener());
}

/** Call after a confirmed save succeeded, together with showing the saved records. */
export function moneyMoved(kind: MoneyMoveKind, before: number, after: number) {
  // A wallet outside Total Budget: nothing on the pocket changed.
  if (before === after) return;
  landed = POCKET_SCREENS.includes(current); // saved right on it, as quick add does
  // Two saves before the pocket was seen count as one, from the number still on screen.
  change({ id: ++lastId, kind, before: pending ? pending.before : before, after });
}

/** Call with the path of the screen on show, whenever it changes. */
export function screenShown(path: string) {
  if (path === current) return;
  current = path;
  if (!pending) return;
  if (landed || !POCKET_SCREENS.includes(path)) change(null);
  else landed = true;
}

/** Undo, restore or reset: the waiting news is no longer true. */
export function dropMoneyMove() { change(null); }

/** Takes the news for one screen, so that it can play only once and only there. */
export function takeMoneyMove(by: string) { change(null, by); }

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const getPending = () => pending;
const getTaken = () => taken;

/** waiting: keep showing this old total for now. playing: the move to play, the same object until the next one. */
export type MovedMoney = { waiting: number | null; playing: MoneyMove | null };

/** For a screen with a pocket. Pass the result to Pocket and to its MoneyText. */
export function useMoneyMoved(focused: boolean): MovedMoney {
  const screen = useId();
  const waiting = useSyncExternalStore(subscribe, getPending, getPending);
  const last = useSyncExternalStore(subscribe, getTaken, getTaken);
  // Before the screen is painted, so the new total never flashes ahead of the count.
  useLayoutEffect(() => { if (focused && waiting) takeMoneyMove(screen); }, [focused, waiting, screen]);
  const playing = last?.by === screen ? last.move : null;
  return useMemo(() => ({ waiting: waiting ? waiting.before : null, playing }), [waiting, playing]);
}
