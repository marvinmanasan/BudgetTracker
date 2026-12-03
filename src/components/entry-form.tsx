import { BudgetCalendar } from './budget-calendar';
import { CenteredPopup } from './centered-popup';
import { useRouter, useFocusEffect } from 'expo-router';
import { type ComponentRef, useCallback, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, BackHandler, Keyboard, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { BackButton, Field, ReadState, useUI } from './bulsa-form';
import { CategoryPicker } from './category-picker';
import { BulsaButton } from './bulsa-button';
import { MonthlyLimitNotice } from './monthly-limit-notice';
import { monthlyTotals } from '../lib/ledger';
import { MoneyReview } from './money-review';
import { BulsaScreen } from './bulsa-screen';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useLedger, useSaveAction } from '../hooks/use-ledger';
import { newRecordId } from '../lib/form-money';
import { formatCentavos, parseAmountToCentavos } from '../lib/money';
import { expenseWalletChoices, expenseAvailable } from '../lib/expense-wallets';
import { localDate } from '../lib/validation';
import { displayDate, parseDisplayDate } from '../lib/display-date';
import { saveTransaction, updateTransaction } from '../storage/transactions';
import { transactionDraft, editedTransaction, editPreview, balanceEffectsSignature } from '../lib/editing';
import type { Transaction } from '../types/transaction';

export function EntryForm({ original, initialType }: { original?: Transaction; initialType?: Transaction['type'] }) {
  const ledger = useLedger();
  return <EntryFields original={original} ledger={ledger} initialType={initialType} />;
}

export function EntryFields({ original: incoming, ledger, initialType = 'expense' }: { original?: Transaction; initialType?: Transaction['type']; ledger: ReturnType<typeof useLedger> }) {
  const router = useRouter();
  const ui = useUI();
  const [original] = useState(incoming);
  const initial = original ? transactionDraft(original) : undefined;
  const [reviewing, setReviewing] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [id] = useState(() => original?.id ?? newRecordId('entry'));
  const [type, setType] = useState<Transaction['type']>(original?.type ?? initialType);
  const [amount, setAmount] = useState(initial?.amount ?? '');
  const [category, setCategory] = useState(initial?.category ?? (type === 'income' ? 'Salary' : 'Food'));
  const [date, setDate] = useState(() => initial?.date ?? displayDate(localDate()));
  const [choicesBusy, setChoicesBusy] = useState(false);
  const [walletId, setWalletId] = useState<string | null>(initial?.walletId ?? ledger.balances?.wallets.find(wallet => wallet.name.toLocaleLowerCase() === 'cash')?.id ?? null);
  const [walletTouched, setWalletTouched] = useState(false);
  const [picker, setPicker] = useState(false);
  const [setupWallet, setSetupWallet] = useState<{ id: string; previous: typeof ledger.data } | null>(null);
  const [payment] = useState(initial?.payment ?? '');
  const [note, setNote] = useState(initial?.note ?? '');
  const { data, balances, loading, error: readError, reload } = ledger;
  const { busy, error, run } = useSaveAction();
  const blocked = busy || choicesBusy;
  const cashWalletId = balances?.wallets.find(wallet => wallet.name.toLocaleLowerCase() === 'cash')?.id ?? null;
  const selectedWalletId = walletId ?? cashWalletId;
  const selected = balances?.wallets.find(w => w.id === selectedWalletId);
  const { dark, colors, preferences } = useBulsaTheme();
  const [baseline] = useState(() => ({ amount, category, date, walletId: selectedWalletId, payment, note, type }));
  const dirty = amount !== baseline.amount || category !== baseline.category || date !== baseline.date ||
    (walletTouched && selectedWalletId !== (initial?.walletId ?? cashWalletId)) || payment !== baseline.payment || note !== baseline.note || type !== baseline.type;
  const leave = useCallback(() => {
    const exit = () => router.canGoBack() ? router.back() : router.replace('/');
    if (!dirty) { exit(); return; }
    Alert.alert('Discard Entry?', 'Your changes haven’t been saved.', [
      { text: 'Keep Editing', style: 'cancel' },
      { text: 'Discard Entry', style: 'destructive', onPress: exit },
    ]);
  }, [dirty, router]);
  const amountRef = useRef<ComponentRef<typeof TextInput>>(null);
  const dateRef = useRef<ComponentRef<typeof TextInput>>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const positions = useRef({ amount: 0, date: 0 });
  const [issue, setIssue] = useState<{ field: 'amount' | 'date'; message: string } | null>(null);
  function report(field: 'amount' | 'date', message: string) {
    setIssue({ field, message });
    (field === 'amount' ? amountRef : dateRef).current?.focus();
    scroll.current?.scrollTo({ y: Math.max(0, positions.current[field] - 12), animated: false });
    AccessibilityInfo.announceForAccessibility(message);
  }
  function validateFields() {
    if (parseAmountToCentavos(amount) === null) {
      const message = /^\d+\.\d{3,}$/.test(amount.trim()) ? 'Use up to two decimal places.' :
        !amount.trim() || Number(amount) <= 0 ? 'Enter an amount above ₱0.' : 'Enter a valid amount in pesos.';
      report('amount', message);
      return false;
    }
    try { parseDisplayDate(date); }
    catch (cause) { report('date', cause instanceof Error ? cause.message : 'Check the date.'); return false; }
    setIssue(null);
    return true;
  }
  useFocusEffect(useCallback(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (blocked) return true;
      if (Keyboard.isVisible()) { Keyboard.dismiss(); return true; }
      if (picker) { setPicker(false); return true; }
      if (reviewing) { setReviewing(false); return true; }
      if (dirty) { leave(); return true; }
      return false;
    });
    return () => listener.remove();
  }, [blocked, dirty, leave, picker, reviewing]));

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

  let entryMonth: string | undefined;
  try { entryMonth = parseDisplayDate(date).slice(0, 7); } catch { /* Validation is shown when saving. */ }
  const monthSpent = useMemo(() => data && entryMonth ? monthlyTotals(data, entryMonth).expenseCentavos : 0, [data, entryMonth]);
  const draftAmount = parseAmountToCentavos(amount);
  const previousEffect = original?.type === 'expense' && entryMonth && original.date.startsWith(entryMonth + '-') ? original.amountCentavos : 0;
  const projectedAmount = draftAmount === null ? undefined : Number(BigInt(monthSpent) - BigInt(previousEffect) + BigInt(draftAmount));
  const projected = projectedAmount !== undefined && Number.isSafeInteger(projectedAmount) && projectedAmount >= 0 ? projectedAmount : undefined;

  async function save() {
    if (choicesBusy) return;
    const saved = await run(async () => {
      if (original) {
        if (!preview) throw new Error('Review your changes before saving.');
        await updateTransaction(editedTransaction(original, draft), 'bulsa.db', original, balanceEffectsSignature(preview));
        return;
      }
      const storedDate = parseDisplayDate(date);
      const amountCentavos = parseAmountToCentavos(amount);
      if (amountCentavos === null) throw new Error('Enter an amount greater than zero, with up to two decimal places.');
      if (type === 'expense' && selected && selected.balanceCentavos < amountCentavos) throw new Error('Not enough money in this wallet. Choose another wallet or lower the expense.');
      await saveTransaction({ id, type, amountCentavos, category, date: storedDate, walletId: selectedWalletId, paymentMethod: payment.trim() || 'Not specified', note: note.trim() || undefined });
    });
    if (saved && original) { router.back(); return; }
    if (saved) router.replace({ pathname: '/activity', params: { message: `${type === 'expense' ? 'Expense saved' : 'Income saved'} to ${selected?.name ?? 'Cash'}.` } });
  }

  if (picker) return <BulsaScreen header={<BackButton title="‹ Back to Transaction" onPress={() => setPicker(false)} />}>
    <Text style={ui.title}>Choose Wallet</Text>
    {loading || readError || !balances ? <ReadState loading={loading} error={readError} retry={() => void reload()} /> : <>
      {(type === 'expense' ? expenseWalletChoices(balances.wallets, original) : balances.wallets.filter(w => !w.hidden || w.id === original?.walletId)).map(w => {
        const available = expenseAvailable(w, original);
        const insufficient = type === 'expense' && draftAmount !== null && draftAmount > available && !(original?.walletId === w.id && draftAmount <= original.amountCentavos);
        return <Pressable key={w.id} disabled={insufficient} style={[ui.card, selectedWalletId === w.id && ui.selected, insufficient && { backgroundColor: dark ? colors.surface : '#FCFAF8' }]} accessibilityRole="radio" accessibilityState={{ checked: selectedWalletId === w.id, disabled: insufficient }} onPress={() => { setWalletTouched(true); if (!w.configured && type === 'expense') {
          setSetupWallet({ id: w.id, previous: data });
          router.push({ pathname: '/wallets/[id]', params: { id: w.id, setup: 'entry' } });
        } else { setWalletId(w.id); setPicker(false); } }}>
          <Text style={ui.heading}>{w.configured || type === 'income' ? w.name : `Set Up ${w.name}`}{insufficient ? '' : '  ›'}</Text><Text style={ui.body}>{w.configured ? formatCentavos(available) : type === 'income' ? 'Income starts at ₱0.00' : 'Starting Balance Not Set'}</Text><Text style={[ui.caption, insufficient && { color: dark ? colors.muted : '#5E4B43' }]}>{insufficient ? 'Not Enough for This Expense' : !w.configured && type === 'income' ? 'This income sets up the wallet' : w.included ? 'Included in Total Budget' : 'Not Included'}</Text>
        </Pressable>;
      })}
      {type === 'expense' && <Text style={ui.caption}>Only funded wallets are shown. Enter an amount to check which can cover it. Manage starting balances in Wallets.</Text>}
    </>}
  </BulsaScreen>;



  return <BulsaScreen scrollRef={scroll} header={<BackButton disabled={blocked} onPress={leave} />}>
    <Text style={ui.title}>{original ? (type === 'expense' ? 'Edit Expense' : 'Edit Income') : type === 'expense' ? 'Add Expense' : 'Add Income'}</Text>
    {!original && <View style={ui.row}>{(['expense', 'income'] as const).map(value => <Pressable disabled={blocked} key={value} accessibilityRole="radio" accessibilityLabel={value === 'expense' ? 'Expense' : 'Income'} accessibilityState={{ checked: type === value, disabled: blocked }} style={[ui.choice, type === value && ui.selected]} onPress={() => { setType(value); setCategory(value === 'expense' ? 'Food' : 'Salary'); }}><Text style={ui.body}>{type === value ? '✓ ' : ''}{value === 'expense' ? 'Expense' : 'Income'}</Text></Pressable>)}</View>}
    {loading || readError || !balances ? <ReadState loading={loading} error={readError} retry={() => void reload()} /> : <>
      <View onLayout={e => { positions.current.amount = e.nativeEvent.layout.y; }}>
        <Field inputRef={amountRef} issue={issue?.field === 'amount' ? issue.message : undefined} label="Amount (PHP)" placeholder="0.00" keyboardType="decimal-pad" value={amount} onChangeText={value => { setAmount(value); if (issue?.field === 'amount') setIssue(null); }} editable={!blocked} />
      </View>
      <BulsaButton secondary disabled={blocked || !selected} title={`Wallet: ${selected?.name ?? 'Choose Wallet'}  ›`} onPress={() => setPicker(true)} />
      <Text style={ui.caption}>{selected && type === 'income' && !selected.configured ? 'This income starts the wallet at ₱0, then adds to its balance.' : selected?.included ? 'This entry affects the wallet and Total Budget.' : selected ? 'This entry affects this wallet only. Expenses still count in monthly spending.' : 'Choose the Cash wallet to record this entry.'}</Text>
      {original && <Text style={ui.caption}>Current {type === 'income' ? 'source' : 'category'}: {category}. Older labels stay available on this record.</Text>}
      <CategoryPicker retainedValue={original?.category} key={type} kind={type} value={category} onChange={setCategory} disabled={busy} onBusyChange={setChoicesBusy} />
      <View onLayout={e => { positions.current.date = e.nativeEvent.layout.y; }}>
        <Field action={<BudgetCalendar label="Choose Date" value={date} disabled={blocked} onChange={value => { setDate(value); if (issue?.field === 'date') setIssue(null); }} />} inputRef={dateRef} issue={issue?.field === 'date' ? issue.message : undefined} label="Date (MM-DD-YYYY)" placeholder="MM-DD-YYYY" value={date} onChangeText={value => { setDate(value); if (issue?.field === 'date') setIssue(null); }} editable={!blocked} autoCapitalize="none" autoCorrect={false} maxLength={10} />
      </View>
      <Field label="Note · Optional" value={note} onChangeText={setNote} editable={!blocked} multiline />
      {preferences.showMonthlyLimitOnExpense && type === 'expense' && entryMonth && <MonthlyLimitNotice disabled={blocked} month={entryMonth} spent={monthSpent} projected={projected} />}
      {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
      {!!previewError && <Text style={ui.error}>{previewError}</Text>}
      <BulsaButton title={busy ? 'Saving…' : original ? 'Review Changes' : type === 'expense' ? 'Review Expense' : 'Review Income'} disabled={blocked} onPress={() => { if (!validateFields()) return; if (original && data) { try { editPreview(data, editedTransaction(original, draft)); setPreviewError(''); setReviewing(true); } catch (cause) { setPreviewError(cause instanceof Error ? cause.message : 'Check your fields.'); } } else { Keyboard.dismiss(); setReviewing(true); } }} />
      {original && <BulsaButton secondary title="Cancel" disabled={blocked} onPress={leave} />}
    </>}
    {reviewing && !original && <CenteredPopup onClose={() => setReviewing(false)} busy={blocked} footer={<>
      <BulsaButton title={busy ? 'Saving…' : type === 'expense' ? 'Confirm Expense' : 'Confirm Income'} disabled={blocked || loading || !!readError || !data} onPress={() => void save()} />
      <BulsaButton secondary title="Keep Editing" disabled={blocked} onPress={() => setReviewing(false)} />
    </>}>
      <View style={{ gap: 12 }}>
        <View style={{ gap: 4 }}>
          <Text style={ui.title}>{type === 'expense' ? 'Review Expense' : 'Review Income'}</Text>
          <Text style={ui.money}>{formatCentavos(draftAmount ?? 0)}</Text>
        </View>
        <Text style={ui.body}>Wallet: {selected?.name ?? 'Cash'}</Text>
        <Text style={ui.body}>Category: {category}</Text>
        <Text style={ui.body}>Date: {date}</Text>
        {type === 'expense' && <Text style={ui.body}>Payment Method: {selected?.name ?? 'Cash'}</Text>}
        <Text style={ui.body}>Note: {note.trim() || 'None'}</Text>
      </View>
      {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
      {!!readError && <Text style={ui.error}>{readError}</Text>}
    </CenteredPopup>}
    {reviewing && original && <CenteredPopup onClose={() => setReviewing(false)} busy={blocked}><Text style={ui.title}>Review Changes</Text>{!preview ? <Text style={ui.error}>{validation || 'Could not preview changes.'}</Text> : <><MoneyReview before={preview.before} after={preview.after} walletIds={[original.walletId, selectedWalletId]} /><Text style={ui.caption}>This updates the original record once. Income and spending totals follow the corrected amount and date. Transfers and adjustments stay unchanged.</Text><BulsaButton title={busy ? 'Saving…' : 'Save Changes'} disabled={blocked} onPress={() => void save()} /></>}{!!error && <><Text style={ui.error}>{error}</Text><BulsaButton secondary title="Refresh Balances" disabled={blocked} onPress={() => { setReviewing(false); void reload(); }} /></>}<BulsaButton secondary title="Keep Editing" disabled={blocked} onPress={() => setReviewing(false)} /></CenteredPopup>}
  </BulsaScreen>;
}
