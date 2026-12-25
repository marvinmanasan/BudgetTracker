import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';
import { newRecordId } from '../lib/form-money';
import { shortPesos } from '../lib/alkansya';
import { localDate } from '../lib/validation';
import { feedback } from '../services/feedback';
import { breakOpenGoal, openGoalAgain, punchIponWeek, recordSavingsContributionWithState, startIpon, undoSavingsContribution, type Savings, type SavingsContribution, type SavingsGoal } from '../storage/savings';
import { showSaved } from './daily-store';
import { savingsResource } from './use-savings';

// One-tap savings: a coin, a punch, breaking open. One save at a time, for every savings screen.
// Undo covers the newest coin or punch only. It stays while the user changes screens, and has
// nothing to do with the Undo of a deleted expense.

/** How long Undo stays, unless the phone's accessibility setting asks for more time. */
const UNDO_MS = 5000;
/** The second tap of a double tap comes after the save is done, so it is told apart by time. */
const DOUBLE_TAP_MS = 400;

type SavedTap = { record: SavingsContribution; message: string; /** The same without the amount, for screens that hide money. */ quietMessage: string };
type State = {
  /** The record that Undo removes. */
  undo: SavedTap | null; undoing: boolean; undoError: string;
  busy: boolean;
  /** Why the last tap was not saved, and the goal it was for. */
  error: { goalId: string; text: string } | null;
};

const none = { undo: null, undoing: false, undoError: '' };
let state: State = { ...none, busy: false, error: null };
let lastTap = -DOUBLE_TAP_MS;
let timer: ReturnType<typeof setTimeout> | undefined;
let turn = 0;
const listeners = new Set<() => void>();
function change(next: Partial<State>) { state = { ...state, ...next }; listeners.forEach(listener => listener()); }

const reason = (cause: unknown, fallback: string) => cause instanceof Error ? cause.message : fallback;

function forget() { turn++; clearTimeout(timer); change(none); }

function startTimer() {
  const mine = ++turn, shownAt = performance.now();
  clearTimeout(timer);
  const hideAfter = (wanted: number) => {
    if (mine !== turn) return;
    clearTimeout(timer);
    timer = setTimeout(forget, Math.max(0, wanted - (performance.now() - shownAt)));
  };
  hideAfter(UNDO_MS);
  AccessibilityInfo.getRecommendedTimeoutMillis(UNDO_MS).then(wanted => { if (wanted > UNDO_MS) hideAfter(wanted); }).catch(() => {});
}

// A record that was changed, deleted, restored over, or closed inside a broken goal cannot be undone any more.
savingsResource.subscribe(() => {
  const waiting = state.undo?.record, data = savingsResource.get().data;
  if (!waiting || state.undoing || !data) return;
  const now = data.contributions.find(row => row.id === waiting.id);
  const same = now && now.goalId === waiting.goalId && now.amountCentavos === waiting.amountCentavos && now.date === waiting.date && now.note === waiting.note;
  if (!same || data.goals.find(goal => goal.id === waiting.goalId)?.brokenOn) forget();
});

/** Runs one tap. False when it was ignored (still saving, or the second half of a double tap) or failed. */
async function tap(goalId: string, work: () => Promise<Savings>, accepted?: () => void, saved?: { id: string; message: string; quietMessage: string }): Promise<boolean> {
  const now = performance.now();
  if (state.busy || now - lastTap < DOUBLE_TAP_MS) return false;
  lastTap = now;
  accepted?.();
  change({ busy: true, error: null });
  try {
    const savings = await work();
    showSaved(savingsResource, savings);
    const record = saved && savings.contributions.find(row => row.id === saved.id);
    change({ busy: false, ...(record && { ...none, undo: { record, message: saved.message, quietMessage: saved.quietMessage } }) });
    if (record) startTimer();
    feedback('success');
    return true;
  } catch (cause) {
    feedback('error');
    change({ busy: false, error: { goalId, text: reason(cause, 'Could not save.') } });
    return false;
  }
}

/** Saves a coin at once. accepted runs right away, so the coin can fall while the record saves. */
export function dropCoin(goal: SavingsGoal, amountCentavos: number, accepted?: () => void) {
  const id = newRecordId('savings');
  return tap(goal.id, () => recordSavingsContributionWithState({ id, goalId: goal.id, amountCentavos, date: localDate(), note: '' }), accepted,
    { id, message: `${shortPesos(amountCentavos)} saved to ${goal.title}.`, quietMessage: `Saved to ${goal.title}.` });
}
export function punchWeek(goalId: string, week: number, amountCentavos: number) {
  const id = newRecordId('savings');
  return tap(goalId, () => punchIponWeek({ id, goalId, week }), undefined,
    { id, message: `Week ${week} punched, ${shortPesos(amountCentavos)} saved.`, quietMessage: `Week ${week} punched.` });
}
export function startIponCard() { return tap('ipon', () => startIpon(newRecordId('goal'))); }
export function breakOpen(goalId: string) { return tap(goalId, () => breakOpenGoal(goalId)); }
export function openAgain(goalId: string) { return tap(goalId, () => openGoalAgain(goalId)); }

export async function undoSavings(): Promise<boolean> {
  const waiting = state.undo;
  if (!waiting || state.busy) return false;
  clearTimeout(timer);
  turn++;
  change({ busy: true, undoing: true, undoError: '' });
  try {
    showSaved(savingsResource, await undoSavingsContribution(waiting.record.id));
    change({ busy: false, ...none });
    feedback('success');
    return true;
  } catch (cause) {
    feedback('error');
    change({ busy: false, undoing: false, undoError: reason(cause, 'Could not undo. Try again.') });
    startTimer();
    return false;
  }
}
export function dismissSavingsUndo() { if (!state.undoing) forget(); }
export function clearSavingsError() { if (state.error) change({ error: null }); }

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
/** For checks on new patches: a record that can still be undone does not earn one yet. */
export const getSavingsTaps = () => state;
export function useSavingsTaps() { return useSyncExternalStore(subscribe, getSavingsTaps, getSavingsTaps); }
