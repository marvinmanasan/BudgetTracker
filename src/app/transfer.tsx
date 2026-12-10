import { BudgetCalendar } from '../components/budget-calendar';
import { CenteredPopup } from '../components/centered-popup';
import { useRouter, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler, Pressable, Text, View } from 'react-native';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { BulsaScreen } from '../components/bulsa-screen';
import { BulsaButton } from '../components/bulsa-button';
import { BackButton, Field, ReadState, useUI } from '../components/bulsa-form';
import { useLedger, useSaveAction } from '../hooks/use-ledger';
import { transferPreview } from '../lib/transfers';
import { newRecordId } from '../lib/form-money';
import { parseAmountToCentavos, formatCentavos } from '../lib/money';
import { displayDate, parseDisplayDate } from '../lib/display-date';
import { localDate } from '../lib/validation';
import { recordTransfer } from '../storage/wallets';
import type { Transfer } from '../types/wallet';
import type { Transaction } from '../types/transaction';

const tabularNumbers = { fontVariant: ['tabular-nums'] as const };

function parseFeeToCentavos(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed || /^0+(\.0{1,2})?$/.test(trimmed)) return 0;
  return parseAmountToCentavos(trimmed);
}

function AmountTransition({ before, after }: { before: number; after: number }) {
  const ui = useUI();
  // flexGrow (not flex: 1) so it fills the row beside its label, and keeps its height when stacked below it.
  return <View style={{ flexGrow: 1, flexShrink: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
    <Text style={[ui.body, tabularNumbers, { flex: 1, minWidth: 0, textAlign: 'right' }]}>{formatCentavos(before)}</Text>
    <Text style={[ui.body, tabularNumbers, { width: 18, textAlign: 'center' }]}>→</Text>
    <Text style={[ui.body, tabularNumbers, { flex: 1, minWidth: 0, textAlign: 'right' }]}>{formatCentavos(after)}</Text>
  </View>;
}

export default function TransferScreen() {
  const router = useRouter();
  const ui = useUI();
  const { colors: C } = useBulsaTheme();
  const { compact, fontScale } = useResponsive();
  const { data, balances, loading, error: readError, reload } = useLedger();
  const { busy, error, run } = useSaveAction();
  const [id] = useState(() => newRecordId('transfer'));
  const [from, setFrom] = useState(''), [to, setTo] = useState('');
  const [amount, setAmount] = useState(''), [fee, setFee] = useState(''), [note, setNote] = useState('');
  const [date, setDate] = useState(() => displayDate(localDate()));
  const [picker, setPicker] = useState<'from' | 'to' | null>(null);
  const [review, setReview] = useState<{ record: Transfer; fee?: Transaction; effects: ReturnType<typeof transferPreview> } | null>(null);
  const [validation, setValidation] = useState('');
  const visibleWallets = balances?.wallets.filter(w => !w.hidden) ?? [];
  const requiredAmount = BigInt(parseAmountToCentavos(amount) ?? 1) + BigInt(parseFeeToCentavos(fee) ?? 0);
  const choices = visibleWallets.filter(w => w.id !== (picker === 'from' ? to : from));
  const names = new Map(balances?.wallets.map(w => [w.id, w.name]));
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (busy) return true;
      if (picker) { setPicker(null); return true; }
      if (review) { setReview(null); return true; } return false;
    }); return () => sub.remove();
  }, [busy, picker, review]));
  // Narrow phones or large text: put each balance label above its before → after amounts so numbers keep full width.
  const stackBalances = compact || fontScale > 1.15;
  const balanceRow = stackBalances ? { gap: 2 } : { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, gap: 8 };
  const balanceLabel = stackBalances ? null : { width: '34%' as const };
  function prepare() {
    try {
      if (!from) throw new Error('Choose the wallet the money came from.');
      if (!to) throw new Error('Choose the wallet that received the money.');
      const cents = parseAmountToCentavos(amount);
      if (!data || cents === null) throw new Error('Enter a positive amount with up to two decimal places.');
      const record = { id, fromWalletId: from, toWalletId: to, amountCentavos: cents, date: parseDisplayDate(date), note: note.trim() };
      const feeCents = parseFeeToCentavos(fee);
      if (feeCents === null) throw new Error('Enter a fee of zero or more, with up to two decimal places.');
      const sourceName = data.wallets.find(wallet => wallet.id === from)?.name;
      const destinationName = data.wallets.find(wallet => wallet.id === to)?.name;
      const feeRecord: Transaction | undefined = feeCents > 0 ? {
        id: newRecordId('transfer-fee'), type: 'expense', amountCentavos: feeCents,
        category: 'Transfer Fee', date: record.date, paymentMethod: sourceName ?? 'Transfer',
        note: `Transfer to ${destinationName ?? 'another wallet'}`, walletId: from,
      } : undefined;
      setReview({ record, fee: feeRecord, effects: transferPreview(data, record, feeRecord) }); setValidation('');
    } catch (cause) { setValidation(cause instanceof Error ? cause.message : 'Check the transfer.'); }
  }
  async function save() {
    if (!review) return;
    const saved = await run(() => recordTransfer(review.record, 'bulsa.db', review.effects.signature, review.fee));
    if (saved) router.replace({ pathname: '/activity', params: { message: review.fee ? 'Transfer and fee recorded. Fee counts as spending.' : 'Transfer recorded. No fee was added.' } });
  }
  function walletRow(wallet: (typeof choices)[number], index: number, rows: typeof choices) {
    const insufficient = picker === 'from' && wallet.configured && BigInt(wallet.balanceCentavos) < requiredAmount;
    const disabled = busy || insufficient;
    return <Pressable key={wallet.id} accessibilityRole="button" accessibilityLabel={wallet.configured ? wallet.name : `Set Up ${wallet.name}`} accessibilityState={{ disabled }} disabled={disabled} onPress={() => {
      if (!wallet.configured) { router.push({ pathname: '/wallets/[id]', params: { id: wallet.id } }); return; }
      if (picker === 'from') setFrom(wallet.id); else setTo(wallet.id);
      setPicker(null);
    }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 14, paddingHorizontal: 16, borderBottomWidth: index === rows.length - 1 ? 0 : 1, borderBottomColor: C.track, opacity: disabled ? 0.5 : pressed ? 0.7 : 1 })}>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text style={[ui.body, { fontWeight: '600' }]}>{wallet.name}</Text>
        {wallet.configured && <Text style={ui.caption}>{insufficient ? 'Not enough recorded money' : wallet.included ? 'Included in Total Budget' : 'Not Included'}</Text>}
      </View>
      <Text style={wallet.configured ? ui.body : [ui.body, { color: C.accent }]}>{wallet.configured ? formatCentavos(wallet.balanceCentavos) : 'Set Up'}</Text>
      <Text accessible={false} style={[ui.body, { color: C.accent }]}>›</Text>
    </Pressable>;
  }
  if (picker) return <BulsaScreen key={picker} header={<BackButton disabled={busy} onPress={() => setPicker(null)} />}>
    <Text style={ui.title}>{picker === 'from' ? 'Transfer From' : 'Transfer To'}</Text>
    {loading || readError || !data || !balances ? <ReadState loading={loading} error={readError} retry={() => void reload()} /> : <>
      <Text style={ui.caption}>{picker === 'from' ? 'Choose the wallet the money came from.' : 'Choose the wallet that received the money. Its balance can be ₱0.'}</Text>
      {!choices.length && <Text style={ui.body}>No other visible wallet is available. Add a wallet to record this transfer.</Text>}
      {choices.length > 0 && <View style={[ui.card, { padding: 0, gap: 0, overflow: 'hidden' }]}>{choices.map(walletRow)}</View>}
      {choices.some(w => !w.configured) && <Text style={ui.caption}>To use a new wallet, set its starting balance first. If it was empty, use ₱0.</Text>}
      <BulsaButton secondary title="Add Wallet" disabled={busy} onPress={() => router.push('/wallets/add')} />
    </>}
  </BulsaScreen>;
  return <BulsaScreen key="transfer" header={<BackButton disabled={busy} />}>
    <Text style={ui.title}>{'Transfer Money Between Wallets'}</Text>
    <Text style={ui.caption}>Record money you already moved from one account to another. Bulsa updates your records only.</Text>
    {loading || readError || !data || !balances ? <ReadState loading={loading} error={readError} retry={() => void reload()} /> : <>
    {review && <CenteredPopup onClose={() => setReview(null)} busy={busy} footer={<>
      <BulsaButton title={busy ? 'Saving…' : 'Confirm Transfer'} disabled={busy} onPress={() => void save()} />
      <BulsaButton secondary title="Keep Editing" disabled={busy} onPress={() => setReview(null)} />
    </>}><Text style={ui.title}>Review Transfer</Text>
      <View style={[ui.card, { padding: 16, gap: 10 }]}>
        <Text style={ui.heading}>{names.get(from)} → {names.get(to)}</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <Text style={ui.body}>Transfer</Text><Text style={[ui.body, tabularNumbers]}>{formatCentavos(review.record.amountCentavos)}</Text>
        </View>
        {!!review.fee && <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <Text style={ui.body}>Transfer fee</Text><Text style={[ui.body, tabularNumbers]}>{formatCentavos(review.fee.amountCentavos)}</Text>
        </View>}
        <View style={{ height: 1, backgroundColor: C.track }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <Text style={[ui.body, tabularNumbers, { fontWeight: '700', flexShrink: 1 }]}>Total from {names.get(from)}</Text>
          <Text style={[ui.body, tabularNumbers, { fontWeight: '700' }]}>{formatCentavos(review.record.amountCentavos + (review.fee?.amountCentavos ?? 0))}</Text>
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <Text style={ui.heading}>Wallet balances</Text>
        {([['From', from], ['To', to]] as const).map(([label, id]) => <View key={id} style={balanceRow}>
          <Text style={[ui.body, balanceLabel, { flexShrink: 1 }]}>{label}: {names.get(id)}</Text>
          <AmountTransition before={review.effects.before.wallets.find(w => w.id === id)!.balanceCentavos} after={review.effects.after.wallets.find(w => w.id === id)!.balanceCentavos} />
        </View>)}
      </View>
      <View style={balanceRow}>
        <Text style={[ui.body, balanceLabel, { fontWeight: '600' }]}>Total Budget</Text>
        <AmountTransition before={review.effects.before.totalCentavos} after={review.effects.after.totalCentavos} />
      </View>
      <Text style={ui.caption}>{displayDate(review.record.date)}</Text>
      {!!review.record.note && <Text style={ui.body}>Note: {review.record.note}</Text>}
      {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
    </CenteredPopup>}
      <BulsaButton secondary title={`From: ${names.get(from) ?? 'Choose Wallet'}`} disabled={busy} onPress={() => setPicker('from')} />
      {from && <Text style={ui.caption}>Available: {formatCentavos(balances.wallets.find(wallet => wallet.id === from)?.balanceCentavos ?? 0)}</Text>}
      <BulsaButton secondary title={`To: ${names.get(to) ?? 'Choose Wallet'}`} disabled={busy} onPress={() => setPicker('to')} />
      {to && <Text style={ui.caption}>Current Balance: {formatCentavos(balances.wallets.find(wallet => wallet.id === to)?.balanceCentavos ?? 0)}</Text>}
      <Field editable={!busy} label="Amount (PHP)" value={amount} onChangeText={setAmount} placeholder="0.00" keyboardType="decimal-pad" />
      <Field editable={!busy} label="Transfer / Cash-out fee · Optional (PHP)" value={fee} onChangeText={setFee} placeholder="0.00" keyboardType="decimal-pad" />
      <Field action={<BudgetCalendar label="Choose Date" value={date} disabled={busy} onChange={setDate} />} editable={!busy} label="Date (MM-DD-YYYY)" value={date} onChangeText={setDate} maxLength={10} />
      <Field editable={!busy} label="Note · Optional" value={note} onChangeText={setNote} multiline />
      <BulsaButton title="Review Transfer" disabled={busy} onPress={prepare} />
    </>}
    {!!validation && <Text style={ui.error}>{validation}</Text>}
    {!!error && <><Text style={ui.error}>{error}</Text><BulsaButton secondary title="Refresh and Review Again" disabled={busy} onPress={() => { setReview(null); void reload(); }} /></>}
  </BulsaScreen>;
}
