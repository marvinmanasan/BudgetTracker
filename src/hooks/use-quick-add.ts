import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';
import type { Warning } from '../lib/limit-warnings';
import type { Preferences } from '../lib/preferences';
import { newRecordId } from '../lib/form-money';
import { sharedBalances } from '../lib/ledger';
import { pocketFind, type PocketFind } from '../lib/pocket-finds';
import { UNDO_MS, limitsPassed, quickAddTap, undoDuration, type PassedLimit, type QuickAddResult } from '../lib/quick-adds';
import { localDate } from '../lib/validation';
import { feedback } from '../services/feedback';
import { confirmQuickAddPrice, updateQuickAdd, type QuickAddChip, type QuickAddInput } from '../storage/quick-adds';
import { deleteTransactionWithLedger, saveTransaction } from '../storage/transactions';
import type { Transaction } from '../types/transaction';
import { quickAddsResource, showSaved } from './daily-store';
import { ledgerResource, showSavedEntry, showSavedLedger } from './ledger-store';
import { dropMoneyMove, moneyMoved } from './money-moved';
import { limitsNow, shownAfter, warningAfter } from './limit-warnings';
import { useBulsaTheme } from './use-bulsa-theme';
import { choicesResource } from './use-choices';
import { useSafeRouter } from './use-safe-router';

// A quick add saves in one tap, so its Undo and its message live here, outside every screen: they
// stay while the user changes tabs. This Undo never touches the one for deleted records.

/** saved: the expense that Undo takes back. error: said instead when something failed. */
export type QuickAddNews = { saved: { record: Transaction; walletName: string; passed: PassedLimit[]; /** An early warning. The message then stays until it is tapped. */ warning?: Warning | null; forget?: () => void } | null; error: string };
type Find = { fact: PocketFind; date: string; open: boolean };
type State = { news: QuickAddNews | null; find: Find | null };
/** The paper from before the newest quick add. Undo leaves it closed in the pocket. */
let earlier: Find | null = null;

let state: State = { news: null, find: null };
let saving = false;
// A save takes a few milliseconds, so the second half of a double tap comes after it.
const DOUBLE_TAP_MS = 350;
let lastTap = { note: '', at: 0 };
let count = 0;
/** Goes up with every quick add and Undo, before the new records show. */
export const quickAddCount = () => count;
let stopTimer = () => {};
const listeners = new Set<() => void>();
function show(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach(listener => listener());
}
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const getNews = () => state.news, getFind = () => state.find;
export const useQuickAddNews = () => useSyncExternalStore(subscribe, getNews, getNews);
export const useQuickAddFind = () => useSyncExternalStore(subscribe, getFind, getFind);

/** True while the newest quick add can still be undone. New patches wait for it. */
export const quickAddUndoWaiting = () => !!state.news?.saved;
export function toggleQuickAddFind() { if (state.find) show({ find: { ...state.find, open: !state.find.open } }); }
export function dismissQuickAddNews() { stopTimer(); if (state.news) show({ news: null }); }

/** Calls end when the time for an Undo is over: 5 seconds, or longer when the phone asks for more. Returns a way to stop it. */
export function afterUndoTime(end: () => void): () => void {
  let waiting = true;
  const finish = () => { waiting = false; end(); };
  let timer = setTimeout(finish, UNDO_MS);
  // Some people ask their phone to keep messages longer. The time already passed is a moment.
  void AccessibilityInfo.getRecommendedTimeoutMillis?.(UNDO_MS).then(asked => {
    const ms = undoDuration(asked);
    if (!waiting || ms <= UNDO_MS) return;
    clearTimeout(timer);
    timer = setTimeout(finish, ms);
  }).catch(() => {});
  return () => { waiting = false; clearTimeout(timer); };
}

function tell(news: QuickAddNews, find = state.find) {
  stopTimer();
  show({ news, find });
  stopTimer = news.saved?.warning ? () => {} : afterUndoTime(dismissQuickAddNews);
}

// Restored, reset, edited or deleted elsewhere: the waiting Undo is no longer true.
const KEYS = ['amountCentavos', 'category', 'date', 'note', 'walletId'] as const;
ledgerResource.subscribe(() => {
  const saved = state.news?.saved, data = ledgerResource.get().data;
  if (!saved || !data) return;
  const row = data.transactions.find(item => item.id === saved.record.id);
  if (!row || KEYS.some(key => row[key] !== saved.record[key])) { show({ find: null }); dismissQuickAddNews(); }
});

/** Reads and changes the saved settings, for the early warnings. */
type Settings = { preferences: Preferences; save: (patch: Partial<Preferences>) => Promise<boolean> };

/** Saves one quick add. A tap while another one is being saved, or a double tap on one chip, does nothing more. */
export async function saveQuickAdd({ record, walletName }: { record: Transaction; walletName: string }, settings?: Settings): Promise<void> {
  const at = Date.now(), note = record.note ?? '';
  if (saving || (note === lastTap.note && at - lastTap.at >= 0 && at - lastTap.at < DOUBLE_TAP_MS)) return;
  lastTap = { note, at };
  saving = true;
  try {
    const data = await saveTransaction(record);
    count++;
    showSavedEntry(data, 'expense');
    feedback('success');
    // The bill moves first. What to say about it needs a look through the records.
    setTimeout(() => {
      const fact = pocketFind(data, record);
      earlier = state.find;
      const warning = settings ? warningAfter(data, record, settings.preferences) : null, shown = settings?.preferences.limitWarningsShown;
      // What is over is in the warning already, so it is not said twice.
      tell({ saved: { record, walletName, passed: warning ? [] : limitsPassed(data, record, limitsNow(record.date.slice(0, 7))), warning, forget: warning?.keys.length ? () => { void settings!.save({ limitWarningsShown: shown ?? [] }); } : undefined }, error: '' }, fact && { fact, date: record.date, open: true });
      if (warning?.keys.length) void settings!.save({ limitWarningsShown: shownAfter(shown, warning.keys) });
    }, 0);
  } catch (cause) {
    lastTap.at = 0;
    feedback('error');
    tell({ saved: null, error: `${record.note} was not saved. ${cause instanceof Error ? cause.message : 'Try again.'}` });
  } finally { saving = false; }
}

/** Takes back the newest quick add: the total and the thread are as before, and no bill plays later. */
export async function undoQuickAdd(): Promise<void> {
  const saved = state.news?.saved;
  if (!saved) return;
  lastTap.at = 0;
  // Gone at once, so a second tap finds nothing to undo.
  show({ find: earlier && { ...earlier, open: false } });
  dismissQuickAddNews();
  dropMoneyMove();
  try {
    const { ledger } = await deleteTransactionWithLedger(saved.record.id, 'bulsa.db', saved.record);
    const shown = ledgerResource.get().data;
    count++;
    if (shown) moneyMoved('back', sharedBalances(shown).totalCentavos, sharedBalances(ledger).totalCentavos);
    showSavedLedger(ledger, true);
    // Taken back, so the same mark may be said again.
    saved.forget?.();
  } catch {
    feedback('error');
    tell({ saved: null, error: `Could not undo ${saved.record.note}. You can delete it in Activity.` });
  }
}

/** What a tap on this chip must do now, from the copies on screen. null while there are none. */
export function quickAddStep(chip: QuickAddChip, lastExpenseWalletId?: string): QuickAddResult | null {
  const data = ledgerResource.get().data;
  if (!data) return null;
  // Without a read list, the chip's own mark says whether its category is still there.
  const choices = choicesResource('expense').get().data ?? (chip.needsCategory ? [] : [{ id: chip.id, kind: 'expense' as const, name: chip.category }]);
  return quickAddTap({ chip, recordId: newRecordId('quick'), today: localDate(), wallets: sharedBalances(data).wallets, lastExpenseWalletId, choices });
}

/** A question before the save: the real price, a category again, or another price for one time. */
export type QuickAddQuestion = { kind: 'price' | 'category' | 'once'; chip: QuickAddChip; walletName: string };

export function useQuickAdd() {
  const router = useSafeRouter();
  const { preferences, save } = useBulsaTheme(), { lastExpenseWalletId } = preferences;
  // Read at the tap, so a change of settings does not redraw the chips.
  const settings = useRef({ preferences, save });
  useEffect(() => { settings.current = { preferences, save }; });
  const [question, setQuestion] = useState<QuickAddQuestion | null>(null);
  const tap = useCallback((chip: QuickAddChip) => {
    if (saving) return;
    const step = quickAddStep(chip, lastExpenseWalletId);
    switch (step?.kind) {
      case 'save': void saveQuickAdd(step, settings.current); return;
      case 'choose-category': setQuestion({ kind: 'category', chip, walletName: '' }); return;
      case 'ask-price': {
        const next = quickAddStep({ ...chip, confirmed: true }, lastExpenseWalletId);
        setQuestion({ kind: 'price', chip, walletName: next?.kind === 'save' ? next.walletName : '' });
        return;
      }
      case 'set-up-wallet':
        if (step.walletId) router.push({ pathname: '/wallets/[id]', params: { id: step.walletId, setup: 'entry' } });
        else router.navigate('/wallets');
        return;
      case 'open-form':
        // The form reviews it, so another wallet can be picked.
        router.push({ pathname: '/entry', params: { type: 'expense', category: step.category, amount: String(step.amountCentavos), note: step.note, date: localDate(), reason: step.reason } });
    }
  }, [lastExpenseWalletId, router]);
  /** Another price for one expense. A chip that still needs an answer asks for that first. */
  const hold = useCallback((chip: QuickAddChip) => {
    if (saving) return;
    const step = quickAddStep(chip, lastExpenseWalletId);
    if (step?.kind !== 'save' && !(step?.kind === 'open-form' && step.reason === 'not-enough')) return tap(chip);
    setQuestion({ kind: 'once', chip, walletName: step.kind === 'save' ? step.walletName : '' });
  }, [lastExpenseWalletId, tap]);
  const close = useCallback(() => setQuestion(null), []);
  // The answer is kept first, so it is never asked twice; then the expense is saved.
  const answer = async (save: () => Promise<QuickAddChip[]>, id: string) => {
    const chips = await save();
    showSaved(quickAddsResource, chips);
    setQuestion(null);
    const chip = chips.find(item => item.id === id);
    if (chip) tap(chip);
  };
  return {
    tap, hold, question, close,
    // The chip itself is not saved, so it keeps its price.
    saveOnce: async (chip: QuickAddChip, amountCentavos: number) => { setQuestion(null); tap({ ...chip, amountCentavos }); },
    setPrice: (chip: QuickAddChip, amountCentavos: number) => answer(() => confirmQuickAddPrice(chip.id, amountCentavos), chip.id),
    setChip: (chip: QuickAddInput) => answer(() => updateQuickAdd(chip), chip.id),
  };
}
