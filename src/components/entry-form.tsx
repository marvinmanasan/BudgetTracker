import { feedback } from '../services/feedback';
import { CenteredPopup } from './centered-popup';
import { useFocusEffect } from 'expo-router';
import { type ComponentRef, useCallback, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, Keyboard, type ScrollView, Text, type TextInput, View } from 'react-native';
import { useSafeRouter } from '../hooks/use-safe-router';
import { useDiscardGuard } from '../hooks/use-discard-guard';
import { showSavedMessage } from './saved-toast';
import { Field, ReadState, useUI } from './bulsa-form';
import { CategoryPicker } from './category-picker';
import { BulsaButton } from './bulsa-button';
import { ExpenseLimitPreview, ExpenseLimitReviewRow } from './expense-limit-preview';
import { MoneyReview } from './money-review';
import { BeforeAfter, SheetAmount, SheetChoice, SheetDateRow, SheetRow, SheetRows, SheetScreen, SheetTop } from './bottom-sheet';
import { BulsaSymbol } from './bulsa-symbol';
import { IconTile, Icons, InfoHint, SegmentedControl, friendlyDate, walletIdIcon, type Segment } from './bulsa-ui';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useLedger, useSaveAction } from '../hooks/use-ledger';
import { billsResource, dayAmountsResource } from '../hooks/daily-store';
import { shownAfter, warningAfter } from '../hooks/limit-warnings';
import { afterClosing, ledgerResource, showSavedEntry, showSavedLedger } from '../hooks/ledger-store';
import { categorySymbol } from '../lib/category-icons';
import { newRecordId } from '../lib/form-money';
import { formatCentavos, parseAmountToCentavos } from '../lib/money';
import { expenseWalletChoices, expenseAvailable } from '../lib/expense-wallets';
import { localDate } from '../lib/validation';
import { displayDate, monthName, parseDisplayDate } from '../lib/display-date';
import { deleteTransaction, saveTransaction, updateTransaction } from '../storage/transactions';
import { transactionDraft, editedTransaction, editPreview, balanceEffectsSignature } from '../lib/editing';
import type { Transaction } from '../types/transaction';
import type { Ledger } from '../types/wallet';
import type { EntryStart } from '../lib/entry-params';
import { nextBillDate } from '../lib/bills';
import { monthDay, shortDay } from '../lib/day-names';
import { useCurrentDate } from '../hooks/use-current-date';
import { useResponsive } from '../hooks/use-responsive';
import { popupContentWidth } from '../lib/responsive';
import { BillTile } from './bill-row';
import { RealMoney, StartNote } from './flow-parts';
import { HueTile } from './overview-parts';

const ENTRY_TYPES: Segment<Transaction['type']>[] = [
  { value: 'expense', label: 'Expense', icon: Icons.expense },
  { value: 'income', label: 'Income', icon: Icons.income },
];

const NOT_ENOUGH = 'Not enough money in this wallet. Choose another wallet or lower the expense.';

export function EntryForm({ original, start }: { original?: Transaction; start?: EntryStart }) {
  const ledger = useLedger();
  return <EntryFields original={original} ledger={ledger} start={start} />;
}

/** start: values another screen filled in. They count as untouched, so leaving them asks nothing. */
export function EntryFields({ original: incoming, ledger, start }: { original?: Transaction; start?: EntryStart; ledger: ReturnType<typeof useLedger> }) {
  const router = useSafeRouter();
  const ui = useUI(), today = useCurrentDate(), { width, fontScale } = useResponsive();
  const [original] = useState(incoming);
  const initial = original ? transactionDraft(original) : start;
  const initialWalletId = original?.walletId ?? null;
  const [reviewing, setReviewing] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [id, setId] = useState(() => original?.id ?? newRecordId('entry'));
  const bill = start?.bill, copyOf = start?.copyOf;
  const [type, setType] = useState<Transaction['type']>(original?.type ?? start?.type ?? 'expense');
  const [amount, setAmount] = useState(initial?.amount ?? '');
  const [category, setCategory] = useState(initial?.category ?? (type === 'income' ? 'Salary' : 'Food'));
  const [date, setDate] = useState(() => initial?.date ?? displayDate(localDate()));
  const [choicesBusy, setChoicesBusy] = useState(false);
  // null until a wallet is picked: the default (remembered wallet, else Cash) is worked out below.
  const [walletId, setWalletId] = useState<string | null>(initialWalletId);
  const [walletTouched, setWalletTouched] = useState(false);
  const [picker, setPicker] = useState(false);
  const [setupWallet, setSetupWallet] = useState<{ id: string; previous: typeof ledger.data } | null>(null);
  const [payment] = useState(original ? transactionDraft(original).payment : '');
  const [note, setNote] = useState(initial?.note ?? '');
  const [noteOpen, setNoteOpen] = useState(!!initial?.note);
  const [customIcons, setCustomIcons] = useState<ReadonlyMap<string, string | null>>(new Map());
  // Held from the tap on Save until the form closes: the saved records show everywhere at once,
  // and the closing review must not count this entry a second time.
  const [held, setHeld] = useState<typeof ledger | null>(null);
  // A paid bill says so before the form closes, with a way back.
  const [paid, setPaid] = useState<{ close: () => void } | null>(null);
  const { data, balances, loading, error: readError, reload } = held ?? ledger;
  const { busy, error, run, clearError } = useSaveAction();
  const blocked = busy || choicesBusy;
  const { colors, preferences, save: savePreferences } = useBulsaTheme();
  const cashWalletId = balances?.wallets.find(wallet => wallet.name.toLocaleLowerCase() === 'cash')?.id ?? null;
  // The wallet used last time for this type, while it is still shown and can be used; otherwise Cash.
  const rememberedId = original ? undefined : type === 'expense' ? preferences.lastExpenseWalletId : preferences.lastIncomeWalletId;
  const remembered = rememberedId ? balances?.wallets.find(wallet => wallet.id === rememberedId) : undefined;
  const rememberedUsable = !!remembered && (type === 'expense' ? expenseWalletChoices([remembered]).length > 0 : !remembered.hidden);
  const usualWalletId = rememberedUsable ? remembered.id : cashWalletId;
  // A bill or a copy brings its own wallet, while that one can still be used.
  const given = start?.walletId ? balances?.wallets.find(wallet => wallet.id === start.walletId) : undefined;
  const givenUsable = !!given && !given.hidden && (type === 'income' || given.configured);
  const defaultWalletId = givenUsable ? given.id : usualWalletId;
  const selectedWalletId = walletId ?? defaultWalletId;
  const selected = balances?.wallets.find(w => w.id === selectedWalletId);
  const [baseline] = useState(() => ({ amount, category, date, payment, note, type }));
  const dirty = amount !== baseline.amount || category !== baseline.category || date !== baseline.date ||
    (walletTouched && selectedWalletId !== (initialWalletId ?? defaultWalletId)) || payment !== baseline.payment || note !== baseline.note || type !== baseline.type;
  // Any way out (Close, Cancel, the phone's Back, a link) asks "Discard changes?" while there are typed changes.
  const { discardPopup, allowLeave } = useDiscardGuard(dirty, { busy });
  const leave = useCallback(() => { if (router.canGoBack()) router.back(); else router.replace('/'); }, [router]);
  const amountRef = useRef<ComponentRef<typeof TextInput>>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const positions = useRef({ amount: 0, date: 0 });
  const [issue, setIssue] = useState<{ field: 'amount' | 'date'; message: string } | null>(null);
  function report(field: 'amount' | 'date', message: string) {
    setIssue({ field, message });
    // The date is a row that opens the calendar, so only the amount takes keyboard focus.
    if (field === 'amount') amountRef.current?.focus();
    scroll.current?.scrollTo({ y: Math.max(0, positions.current[field] - 12), animated: false });
    AccessibilityInfo.announceForAccessibility(message);
  }
  function validateFields() {
    if (parseAmountToCentavos(amount) === null) {
      const message = /^[\d,]+\.\d{3,}$/.test(amount.trim()) ? 'Use up to two decimal places.' :
        !amount.trim() || Number(amount) <= 0 ? 'Enter an amount above ₱0.' : 'Enter a valid amount in pesos.';
      report('amount', message);
      return false;
    }
    try { parseDisplayDate(date); }
    catch (cause) { report('date', cause instanceof Error ? cause.message : 'Check the date.'); return false; }
    // Say it before Review, instead of showing a negative balance that cannot be saved. An edit has its own check.
    if (!original && type === 'expense' && selected && selected.balanceCentavos < (parseAmountToCentavos(amount) ?? 0)) { report('amount', NOT_ENOUGH); return false; }
    setIssue(null);
    return true;
  }
  useFocusEffect(useCallback(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (blocked) return true;
      if (Keyboard.isVisible()) { Keyboard.dismiss(); return true; }
      if (picker) { setPicker(false); return true; }
      if (reviewing) { setReviewing(false); return true; }
      // Leaving: the discard guard asks first when there are typed changes.
      return false;
    });
    return () => listener.remove();
  }, [blocked, picker, reviewing]));

  // Resolve the pending choice once, against the ledger refreshed on return.
  if (setupWallet && !loading && balances && data !== setupWallet.previous) {
    if (balances.wallets.some(w => w.id === setupWallet.id && w.configured)) {
      setWalletId(setupWallet.id);
      setPicker(false);
    }
    setSetupWallet(null);
  }

  const draft = { amount, category, date, walletId: selectedWalletId, payment, note };
  let preview: ReturnType<typeof editPreview> | undefined;
  let validation = '';
  if (original && data && reviewing) {
    try { preview = editPreview(data, editedTransaction(original, draft)); }
    catch (cause) { validation = cause instanceof Error ? cause.message : 'Check your fields.'; }
  }

  let entryDate: string | undefined;
  try { entryDate = parseDisplayDate(date); } catch { /* Validation is shown when saving. */ }
  const draftAmount = parseAmountToCentavos(amount);

  async function save() {
    if (choicesBusy) return;
    setHeld(ledger);
    let showRecords = () => {}, saved: { records: Ledger; record: Transaction } | null = null;
    const done = await run(async () => {
      if (original) {
        if (!preview) throw new Error('Review your changes before saving.');
        const records = await updateTransaction(editedTransaction(original, draft), 'bulsa.db', original, balanceEffectsSignature(preview));
        showRecords = () => showSavedLedger(records);
        return;
      }
      const storedDate = parseDisplayDate(date);
      const amountCentavos = parseAmountToCentavos(amount);
      if (amountCentavos === null) throw new Error('Enter an amount greater than zero, with up to two decimal places.');
      if (type === 'expense' && selected && selected.balanceCentavos < amountCentavos) throw new Error(NOT_ENOUGH);
      const record: Transaction = { id, type, amountCentavos, category, date: storedDate, walletId: selectedWalletId, paymentMethod: payment.trim() || 'Not specified', note: note.trim() || undefined };
      const records = await saveTransaction(record, 'bulsa.db', bill && { billId: bill.bill.id, month: bill.month });
      saved = { records, record };
      showRecords = () => { showSavedEntry(records, type); if (bill) { void dayAmountsResource.refreshIfStale(); void billsResource.refreshIfStale(); } };
    });
    // Not saved, or saved after this form lost the screen: then the records show right away.
    if (!done) { setHeld(null); showRecords(); return; }
    // Saved: go back to where the user came from and say so there (no discard question).
    if (original) { allowLeave(); showSavedMessage('Changes saved.'); leave(); afterClosing(showRecords); return; }
    const text = bill ? `${bill.bill.name} is paid.` : `${type === 'expense' ? 'Expense saved' : 'Income saved'} to ${selected?.name ?? 'Cash'}.`;
    const close = () => {
      const { records, record } = saved!, warning = type === 'expense' ? warningAfter(records, record, preferences) : null;
      allowLeave();
      if (warning) showSavedMessage(text, { strong: warning.say, stay: true }); else if (!bill) showSavedMessage(text);
      leave();
      afterClosing(() => {
        showRecords();
        void savePreferences({
          // Remember this wallet for the next entry of this type (only after the entry is saved). A bill has its own.
          ...(!bill && selectedWalletId ? type === 'expense' ? { lastExpenseWalletId: selectedWalletId } : { lastIncomeWalletId: selectedWalletId } : null),
          ...(warning?.keys.length ? { limitWarningsShown: shownAfter(preferences.limitWarningsShown, warning.keys) } : null),
        });
      });
    };
    // The payment can still be taken back, so what it means for the limits is said when it closes.
    if (bill) { feedback('success'); setPaid({ close }); } else close();
  }
  function finish() {
    if (!paid || busy) return;
    paid.close();
  }
  /** Takes the payment back. The form is still filled in, and the bill is due again. */
  async function takeBack() {
    if (!await run(async () => { await deleteTransaction(id); })) return;
    // Its old id stays with the deleted record.
    setId(newRecordId('entry')); setPaid(null); setReviewing(false); setHeld(null);
    void ledgerResource.refreshIfStale(); void dayAmountsResource.refreshIfStale(); void billsResource.refreshIfStale();
  }

  const walletPicker = picker && <CenteredPopup plain onClose={() => setPicker(false)}>
    <SheetTop title="Choose Wallet" onClose={() => setPicker(false)} />
    {loading || readError || !balances ? <ReadState loading={loading} error={readError} retry={() => void reload()} /> : <>
      <View accessibilityRole="radiogroup" accessibilityLabel="Wallets">
        {(type === 'expense' ? expenseWalletChoices(balances.wallets, original) : balances.wallets.filter(w => !w.hidden || w.id === original?.walletId)).map((w, at) => {
          const available = expenseAvailable(w, original);
          const insufficient = type === 'expense' && draftAmount !== null && draftAmount > available && !(original?.walletId === w.id && draftAmount <= original.amountCentavos);
          return <SheetChoice key={w.id} first={at === 0} tile={<IconTile icon={walletIdIcon(w.id)} size={44} />} checked={selectedWalletId === w.id} disabled={insufficient}
            title={w.configured || type === 'income' ? w.name : `Set Up ${w.name}`}
            text={w.configured ? formatCentavos(available) : type === 'income' ? 'Income starts at ₱0.00' : 'Starting Balance Not Set'}
            note={insufficient ? 'Not Enough for This Expense' : !w.configured && type === 'income' ? 'This income sets up the wallet' : w.included ? undefined : 'Not Included'}
            onPress={() => {
              setWalletTouched(true);
              // The sheet would lie over the setup screen.
              setPicker(false);
              if (!w.configured && type === 'expense') {
                setSetupWallet({ id: w.id, previous: data });
                router.push({ pathname: '/wallets/[id]', params: { id: w.id, setup: 'entry' } });
              } else { setWalletId(w.id); setIssue(null); }
            }} />;
        })}
      </View>
      {type === 'expense' && <InfoHint text="Only wallets with money are shown." />}
    </>}
  </CenteredPopup>;

  const loaded = !loading && !readError && !!balances;
  const showLimit = preferences.showMonthlyLimitOnExpense && type === 'expense' && !!entryDate && !!data;
  const walletName = selected?.name ?? 'Cash';
  const walletHint = !selected ? 'Choose the Cash wallet to record this entry.'
    : type === 'income' && !selected.configured ? 'Starts this wallet at ₱0'
      : start?.amount && amount === start.amount && type === 'expense' && draftAmount !== null && draftAmount > selected.balanceCentavos
        ? `Not enough money in ${selected.name}. Choose another wallet.`
        : !selected.included ? 'Not in Total Budget' : '';
  function openReview() {
    clearError();
    if (!validateFields()) return;
    if (original && data) {
      try { editPreview(data, editedTransaction(original, draft)); setPreviewError(''); setReviewing(true); }
      catch (cause) { setPreviewError(cause instanceof Error ? cause.message : 'Check your fields.'); }
    } else { Keyboard.dismiss(); setReviewing(true); }
  }
  // Review rows: wallet, Total Budget (and the limit) before → after this entry.
  const delta = (draftAmount ?? 0) * (type === 'expense' ? -1 : 1);
  const walletBefore = selected?.balanceCentavos ?? 0;
  const totalBefore = balances?.totalCentavos ?? 0;
  const totalAfter = selected?.included ? totalBefore + delta : totalBefore;
  const textRow = (label: string, text: string) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, paddingVertical: 8 }}>
    <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '500', color: colors.text }}>{label}</Text>
    <Text style={{ flex: 1, minWidth: 120, textAlign: 'right', fontSize: 16, lineHeight: 22, color: colors.text }}>{text}</Text>
  </View>;
  // The icon beside the amount, or above it when large text needs the whole width.
  const room = popupContentWidth(width), stacked = fontScale > 1.3;
  const reviewTop = <View style={{ flexDirection: stacked ? 'column' : 'row', alignItems: stacked ? 'flex-start' : 'center', gap: stacked ? 8 : 14 }}>
    <IconTile icon={categorySymbol(category, customIcons)} size={56} />
    <View style={stacked ? null : { flex: 1, minWidth: 0 }}>
      {draftAmount !== null && <RealMoney centavos={draftAmount} sign={type === 'expense' ? '−' : '+'} size={40} lineHeight={46} centsSize={24} maxWidth={stacked ? room : room - Math.ceil(56 * fontScale) - 14} />}
      <Text style={ui.caption}>{category} · {walletName} · {friendlyDate(date)}</Text>
    </View>
  </View>;
  const safe = [walletBefore, walletBefore + delta, totalBefore, totalAfter].every(Number.isSafeInteger);

  return <SheetScreen scrollRef={scroll} header={<SheetTop title={original ? (type === 'expense' ? 'Edit Expense' : 'Edit Income') : type === 'expense' ? 'Add Expense' : 'Add Income'} disabled={blocked} onClose={leave} />} footer={loaded ? <>
    {showLimit && <ExpenseLimitPreview date={entryDate!} data={data!} amount={draftAmount} original={original} />}
    <BulsaButton title={busy ? 'Saving…' : original ? 'Review Changes' : type === 'expense' ? 'Review Expense' : 'Review Income'} disabled={blocked} onPress={openReview} />
    {original && <BulsaButton secondary title="Cancel" disabled={blocked} onPress={leave} />}
  </> : undefined}>
    {bill && <StartNote tile={<BillTile bill={bill.bill} />} title={`${bill.bill.name}, due ${shortDay(bill.dueDate, today)}`} text={`Saving this marks ${monthName(bill.month).split(' ')[0]} paid.`} />}
    {copyOf && <StartNote tile={<HueTile icon={Icons.copy} hue="red" />} title={`Copy of ${copyOf.category}, ${monthDay(copyOf.date, true)}`} text="Dated today. The first one stays." />}
    {!original && !bill && !copyOf && <SegmentedControl label="Entry type" options={ENTRY_TYPES} value={type} disabled={blocked}
      onChange={value => { setType(value); setCategory(value === 'expense' ? 'Food' : 'Salary'); setIssue(null); }} />}
    {!loaded ? <ReadState loading={loading} error={readError} retry={() => void reload()} /> : <>
      <View onLayout={e => { positions.current.amount = e.nativeEvent.layout.y; }}>
        <SheetAmount inputRef={amountRef} value={amount} editable={!blocked}
          issue={issue?.field === 'amount' ? issue.message : undefined} onChangeText={value => { setAmount(value); if (issue?.field === 'amount') setIssue(null); }} />
      </View>
      <CategoryPicker retainedValue={original?.category ?? (type === start?.type ? start.category : undefined)} key={type} kind={type} value={category} onChange={setCategory} disabled={busy} onBusyChange={setChoicesBusy}
        onChoicesChange={choices => setCustomIcons(new Map(choices.map(choice => [choice.name.trim().toLowerCase(), choice.icon ?? null])))} />
      <View style={{ gap: 6 }} onLayout={e => { positions.current.date = e.nativeEvent.layout.y; }}>
        <SheetRows>
          <SheetRow first icon={Icons.wallet} label="Wallet" value={!selected ? 'Choose Wallet' : selected.configured ? `${selected.name} · ${formatCentavos(selected.balanceCentavos)}` : selected.name}
            accessibilityLabel={`Wallet: ${selected?.name ?? 'none'}. Change wallet`} accessibilityValue={selected?.configured ? formatCentavos(selected.balanceCentavos) : undefined}
            disabled={blocked || !selected} onPress={() => { Keyboard.dismiss(); setPicker(true); }} />
          <SheetDateRow value={date} disabled={blocked} onChange={value => { setDate(value); if (issue?.field === 'date') setIssue(null); }} />
          {noteOpen ? <View style={{ paddingVertical: 12, borderTopWidth: 1, borderColor: colors.track }}>
            <Field grouped label="Note" value={note} onChangeText={setNote} editable={!blocked} multiline autoFocus={!initial?.note} />
          </View> : <SheetRow icon={Icons.edit} label="Note" value="Add note" accessibilityLabel="Add note" disabled={blocked} onPress={() => setNoteOpen(true)} />}
        </SheetRows>
        {issue?.field === 'date' && <Text accessibilityLiveRegion="polite" style={ui.error}>{issue.message}</Text>}
        {!!walletHint && <InfoHint text={walletHint} />}
      </View>
      {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
      {!!previewError && <Text style={ui.error}>{previewError}</Text>}
    </>}
    {paid && bill && <CenteredPopup plain onClose={finish} busy={busy} footer={<>
      <BulsaButton title="Done" disabled={busy} onPress={finish} />
      <BulsaButton secondary title={busy ? 'Undoing…' : 'Undo'} disabled={busy} onPress={() => void takeBack()} />
    </>}>
      <View style={{ alignItems: 'center', gap: 12 }}>
        <BulsaSymbol filled name={Icons.select} size={56} tintColor={colors.income} accessible={false} />
        <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[ui.heading, { textAlign: 'center' }]}>{bill.bill.name} is paid</Text>
        <Text style={[ui.body, { textAlign: 'center', color: colors.muted }]}>{walletName} {formatCentavos(walletBefore + delta)}{'\n'}Next bill: {shortDay(nextBillDate(bill.bill, bill.month), today)}</Text>
        {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
      </View>
    </CenteredPopup>}
    {reviewing && !paid && !original && <CenteredPopup plain onClose={() => setReviewing(false)} busy={blocked} footer={<>
      <BulsaButton title={busy ? 'Saving…' : type === 'expense' ? 'Confirm Expense' : 'Confirm Income'} disabled={blocked || loading || !!readError || !data} onPress={() => void save()} />
      <BulsaButton secondary title="Keep Editing" disabled={blocked} onPress={() => setReviewing(false)} />
    </>}>
      <SheetTop title={type === 'expense' ? 'Review Expense' : 'Review Income'} disabled={blocked} onClose={() => setReviewing(false)} />
      {reviewTop}
      {(safe || !!note.trim() || !!bill) && <BeforeAfter rows={safe ? [
        { label: walletName, before: formatCentavos(walletBefore), after: formatCentavos(walletBefore + delta) },
        { label: 'Total Budget', before: formatCentavos(totalBefore), after: formatCentavos(totalAfter) },
      ] : []}>
        {!!note.trim() && textRow('Note', note.trim())}
        {bill && textRow('Next bill', shortDay(nextBillDate(bill.bill, bill.month), today))}
      </BeforeAfter>}
      {showLimit && <ExpenseLimitReviewRow date={entryDate!} data={data!} amount={draftAmount} renderRow={(label, _before, after) => <Text style={ui.caption}>{label}: {after} after this expense.</Text>} />}
      {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
      {!!readError && <Text style={ui.error}>{readError}</Text>}
    </CenteredPopup>}
    {/* Edit-Review draft: same summary as the add review; MoneyReview keeps the old and new wallet rows. */}
    {reviewing && original && <CenteredPopup plain onClose={() => setReviewing(false)} busy={blocked} footer={<>
      {!!preview && <BulsaButton title={busy ? 'Saving…' : 'Save Changes'} disabled={blocked} onPress={() => void save()} />}
      <BulsaButton secondary title="Keep Editing" disabled={blocked} onPress={() => setReviewing(false)} />
    </>}>
      <SheetTop title="Review Changes" disabled={blocked} onClose={() => setReviewing(false)} />
      {reviewTop}
      {!preview ? <Text style={ui.error}>{validation || 'Could not preview changes.'}</Text> : <MoneyReview before={preview.before} after={preview.after} walletIds={[original.walletId, selectedWalletId]} />}
      {!!error && <><Text style={ui.error}>{error}</Text><BulsaButton secondary title="Refresh Balances" disabled={blocked} onPress={() => { setReviewing(false); void reload(); }} /></>}
    </CenteredPopup>}
    {walletPicker}
    {discardPopup}
  </SheetScreen>;
}
