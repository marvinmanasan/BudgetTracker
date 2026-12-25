import { useCallback, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';
import { newRecordId } from '../lib/form-money';
import { categoryRenames } from '../lib/choices';
import { sharedBalances } from '../lib/ledger';
import { pocketFind, type PocketFind } from '../lib/pocket-finds';
import { UNDO_MS, limitsPassed, quickAddTap, undoDuration, type PassedLimit, type QuickAddResult } from '../lib/quick-adds';
import { localDate } from '../lib/validation';
import { feedback } from '../services/feedback';
import { confirmQuickAddPrice, updateQuickAdd, type QuickAddChip, type QuickAddInput } from '../storage/quick-adds';
import { deleteTransactionWithLedger, saveTransaction } from '../storage/transactions';
import type { Transaction } from '../types/transaction';
import type { Ledger } from '../types/wallet';
import { quickAddsResource, showSaved } from './daily-store';
import { ledgerResource, showSavedEntry, showSavedLedger } from './ledger-store';
import { dropMoneyMove, moneyMoved } from './money-moved';
import { budgetPeriodsResource } from './use-budget-periods';
import { useBulsaTheme } from './use-bulsa-theme';
import { categoryPlanResource } from './use-category-plan';
import { choicesResource } from './use-choices';
import { monthlyLimitResource } from './use-monthly-limit';
import { useSafeRouter } from './use-safe-router';
import { spendingLimitsResource } from './use-spending-limits';

// A quick add saves in one tap, so its Undo and its message live here, outside every screen: they
// stay while the user changes tabs. This Undo never touches the one for deleted records.

/** saved: the expense that Undo takes back. error: said instead when something failed. */
export type QuickAddNews = { saved: { record: Transaction; walletName: string; passed: PassedLimit[] } | null; error: string };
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
  stopTimer = afterUndoTime(dismissQuickAddNews);
}

// Restored, reset, edited or deleted elsewhere: the waiting Undo is no longer true.
const KEYS = ['amountCentavos', 'category', 'date', 'note', 'walletId'] as const;
ledgerResource.subscribe(() => {
  const saved = state.news?.saved, data = ledgerResource.get().data;
  if (!saved || !data) return;
  const row = data.transactions.find(item => item.id === saved.record.id);
  if (!row || KEYS.some(key => row[key] !== saved.record[key])) { show({ find: null }); dismissQuickAddNews(); }
});

function passedLimits(data: Ledger, record: Transaction) {
  const month = record.date.slice(0, 7);
  return limitsPassed(data, record, {
    rules: spendingLimitsResource.get().data ?? [], periods: budgetPeriodsResource.get().data ?? [],
    monthlyLimitCentavos: monthlyLimitResource(month).get().data,
    monthlyAllocations: categoryPlanResource(month).get().data?.allocations ?? [],
    renames: categoryRenames(choicesResource('expense').get().data ?? []),
  });
}

/** Saves one quick add. A tap while another one is being saved, or a double tap on one chip, does nothing more. */
export async function saveQuickAdd({ record, walletName }: { record: Transaction; walletName: string }): Promise<void> {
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
      tell({ saved: { record, walletName, passed: passedLimits(data, record) }, error: '' }, fact && { fact, date: record.date, open: true });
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

/** A question before the first save: the real price, or a category again. */
export type QuickAddQuestion = { kind: 'price' | 'category'; chip: QuickAddChip; walletName: string };

export function useQuickAdd() {
  const router = useSafeRouter();
  const lastExpenseWalletId = useBulsaTheme().preferences.lastExpenseWalletId;
  const [question, setQuestion] = useState<QuickAddQuestion | null>(null);
  const tap = useCallback((chip: QuickAddChip) => {
    if (saving) return;
    const step = quickAddStep(chip, lastExpenseWalletId);
    switch (step?.kind) {
      case 'save': void saveQuickAdd(step); return;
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
    tap, question, close,
    setPrice: (chip: QuickAddChip, amountCentavos: number) => answer(() => confirmQuickAddPrice(chip.id, amountCentavos), chip.id),
    setChip: (chip: QuickAddInput) => answer(() => updateQuickAdd(chip), chip.id),
  };
}
