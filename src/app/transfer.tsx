import { typingSound, withInteractionSound } from '../services/feedback';
import { CenteredPopup } from '../components/centered-popup';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { Divider, raised, ReviewAmount } from '../components/flow-parts';
import { useResponsive } from '../hooks/use-responsive';
import { BulsaScreen } from '../components/bulsa-screen';
import { ScreenTop } from '../components/screen-top';
import { BulsaButton } from '../components/bulsa-button';
import { BulsaSymbol } from '../components/bulsa-symbol';
import { AmountCard, ChangeAmounts, Chip, DateChip, IconTile, Icons, walletIdIcon, friendlyDate, type SymbolName } from '../components/bulsa-ui';
import { ReadState, useUI } from '../components/bulsa-form';
import { showSavedMessage } from '../components/saved-toast';
import { SHAPE } from '../constants/shape';
import { useDiscardGuard } from '../hooks/use-discard-guard';
import { useLedger, useSaveAction } from '../hooks/use-ledger';
import { useSafeRouter } from '../hooks/use-safe-router';
import { transferPreview } from '../lib/transfers';
import { newRecordId } from '../lib/form-money';
import { parseAmountToCentavos, formatCentavos } from '../lib/money';
import { FitView } from '../hooks/use-fit';
import { displayDate, parseDisplayDate } from '../lib/display-date';
import { localDate } from '../lib/validation';
import { recordTransfer } from '../storage/wallets';
import type { Transfer } from '../types/wallet';
import type { Transaction } from '../types/transaction';

// "+ Add" as a whole line of the card.
const addLine = { width: '100%', minHeight: 54, borderWidth: 0, borderRadius: 0, paddingHorizontal: 0, justifyContent: 'flex-start' } as const;
const arrowSymbol: SymbolName = { ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' };

function parseFeeToCentavos(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed || /^0+(\.0{1,2})?$/.test(trimmed)) return 0;
  return parseAmountToCentavos(trimmed);
}

type PairWallet = { id: string; hidden: boolean; configured: boolean; balanceCentavos: number };
/**
 * Starting From/To: the remembered pair when both wallets can still be used, otherwise the only
 * two usable wallets (From = the larger balance), otherwise nothing chosen.
 */
function defaultPair(wallets: PairWallet[], rememberedFrom?: string, rememberedTo?: string) {
  const usable = wallets.filter(wallet => !wallet.hidden && wallet.configured);
  const usableId = (id?: string) => !!id && usable.some(wallet => wallet.id === id);
  if (usableId(rememberedFrom) && usableId(rememberedTo) && rememberedFrom !== rememberedTo) return { from: rememberedFrom!, to: rememberedTo!, remembered: true };
  if (usable.length === 2) {
    const [first, second] = usable;
    const [from, to] = BigInt(second.balanceCentavos) > BigInt(first.balanceCentavos) ? [second, first] : [first, second];
    return { from: from.id, to: to.id, remembered: false };
  }
  return { from: '', to: '', remembered: false };
}

/** Before → after; the new value is bold and wraps under the old one when space runs out. */
function AmountTransition({ before, after }: { before: number; after: number }) {
  return <ChangeAmounts before={formatCentavos(before)} after={formatCentavos(after)} />;
}

export default function TransferScreen() {
  const router = useSafeRouter();
  const ui = useUI();
  const { colors: C, preferences, save: savePreferences } = useBulsaTheme();
  const { compact, fontScale } = useResponsive();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { data, balances, loading, error: readError, reload } = useLedger();
  const { busy, error, run } = useSaveAction();
  const [id] = useState(() => newRecordId('transfer'));
  // null until the person picks or swaps a wallet; until then the default pair is used.
  const [pair, setPair] = useState<{ from: string; to: string } | null>(null);
  const [amount, setAmount] = useState(''), [fee, setFee] = useState(''), [note, setNote] = useState('');
  const [showFee, setShowFee] = useState(false), [showNote, setShowNote] = useState(false);
  const [startDate] = useState(() => displayDate(localDate()));
  const [date, setDate] = useState(startDate);
  const [picker, setPicker] = useState<'from' | 'to' | null>(null);
  // A wallet sent to "Set starting balance" from the picker, the side (From/To) it was picked for, and the pair shown then.
  const [setupWallet, setSetupWallet] = useState<{ id: string; side: 'from' | 'to'; pair: { from: string; to: string }; previous: typeof data } | null>(null);
  const [review, setReview] = useState<{ record: Transfer; fee?: Transaction; effects: ReturnType<typeof transferPreview> } | null>(null);
  const [validation, setValidation] = useState('');
  const visibleWallets = balances?.wallets.filter(w => !w.hidden) ?? [];
  const defaults = defaultPair(visibleWallets, preferences.lastTransferFromId, preferences.lastTransferToId);
  // A picked wallet passes the same check as the defaults (visible and set up); one that was hidden or reset falls back,
  // and a fallback never lands on the wallet already on the other side.
  const usable = (walletId: string) => !!walletId && visibleWallets.some(wallet => wallet.id === walletId && wallet.configured);
  const keptFrom = pair && usable(pair.from) ? pair.from : '', keptTo = pair && usable(pair.to) ? pair.to : '';
  const from = keptFrom || (defaults.from === keptTo ? '' : defaults.from);
  const to = keptTo || (defaults.to === from ? '' : defaults.to);
  const lastUsedPair = !pair && defaults.remembered;
  const requiredAmount = BigInt(parseAmountToCentavos(amount) ?? 1) + BigInt(parseFeeToCentavos(fee) ?? 0);
  const choices = visibleWallets.filter(w => w.id !== (picker === 'from' ? to : from));
  const names = new Map(balances?.wallets.map(w => [w.id, w.name]));
  const balanceOf = (walletId: string) => balances?.wallets.find(wallet => wallet.id === walletId)?.balanceCentavos;
  const feePreview = parseFeeToCentavos(fee);
  // Two typed amounts can add up past the largest amount Bulsa supports; then there is no total to show.
  const typedTotal = (parseAmountToCentavos(amount) ?? 0) + (feePreview ?? 0);
  const totalPreview = feePreview && Number.isSafeInteger(typedTotal) ? typedTotal : null;
  // Anything typed or chosen asks "Discard changes?" before leaving; a saved transfer leaves without asking.
  const dirty = amount !== '' || fee !== '' || note !== '' || date !== startDate || (!!pair && (from !== defaults.from || to !== defaults.to));
  const { discardPopup, allowLeave } = useDiscardGuard(dirty, { busy });
  // Back from setting up a wallet (as in Add Expense): once the refreshed records show it set up, it fills the
  // side the person was picking, and the other side stays as it was shown. A source without enough money
  // reopens the picker so "Not enough" is shown.
  if (setupWallet && !loading && balances && data !== setupWallet.previous) {
    const { id: walletId, side, pair: shown } = setupWallet;
    if (usable(walletId)) {
      const funded = side === 'to' || BigInt(balanceOf(walletId) ?? 0) >= requiredAmount;
      setPair(funded ? { ...shown, [side]: walletId } : shown);
      if (!funded) setPicker(side);
    }
    setSetupWallet(null);
  }
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (busy) return true;
      if (picker) { setPicker(null); return true; }
      if (review) { setReview(null); return true; } return false;
    }); return () => sub.remove();
  }, [busy, picker, review]));
  // Narrow phones or large text: put each balance label above its before → after amounts so numbers keep full width.
  const stackBalances = compact || fontScale > 1.15;
  const balanceRow = stackBalances ? { gap: 2 } : { flexDirection: 'row' as const, flexWrap: 'wrap' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, columnGap: 12, rowGap: 2 };
  function closePicker() { if (!busy) setPicker(null); }
  function choose(walletId: string) {
    setPair({ from: picker === 'from' ? walletId : from, to: picker === 'to' ? walletId : to });
    setPicker(null);
  }
  // The picker closes first, so Back from the opened screen returns to the form, not to an open sheet.
  function setUpWallet(walletId: string) {
    if (!picker || busy) return;
    setSetupWallet({ id: walletId, side: picker, pair: { from, to }, previous: data });
    setPicker(null);
    router.push({ pathname: '/wallets/[id]', params: { id: walletId, setup: 'entry' } });
  }
  function addWallet() {
    if (busy) return;
    setPicker(null);
    router.push('/wallets/add');
  }
  function removeFee() { setFee(''); setShowFee(false); }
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
  async function confirm() {
    if (!review) return;
    const saved = await run(() => recordTransfer(review.record, 'bulsa.db', review.effects.signature, review.fee));
    if (saved) {
      // Remember the pair only after the transfer is saved; the next transfer starts with it.
      void savePreferences({ lastTransferFromId: review.record.fromWalletId, lastTransferToId: review.record.toWalletId });
      // Back to Wallets (where Transfer opens from) with a short saved message, never a second tab bar.
      allowLeave();
      showSavedMessage(review.fee ? 'Transfer and fee recorded. Fee counts as spending.' : 'Transfer recorded. No fee was added.');
      router.back();
    }
  }
  function textLink(title: string, onPress: () => void, accessibilityLabel = title) {
    return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ disabled: busy }} disabled={busy} onPress={withInteractionSound(onPress)}
      style={({ pressed }) => ({ alignSelf: 'center', minHeight: 48, paddingHorizontal: 16, justifyContent: 'center', opacity: busy ? 0.45 : pressed ? 0.7 : 1 })}>
      <Text style={{ fontSize: 16, lineHeight: 24, fontWeight: '600', color: C.accent, textAlign: 'center' }}>{title}</Text>
    </Pressable>;
  }
  function walletCard(side: 'from' | 'to') {
    const walletId = side === 'from' ? from : to;
    const caption = side === 'from' ? 'From' : 'To';
    const name = names.get(walletId);
    const balance = balanceOf(walletId);
    return <Pressable accessibilityRole="button" accessibilityLabel={`${caption}: ${name ?? 'Choose wallet'}`} accessibilityValue={balance === undefined ? undefined : { text: formatCentavos(balance) }}
      accessibilityState={{ disabled: busy }} disabled={busy} onPress={withInteractionSound(() => setPicker(side), 'open')}
      style={({ pressed }) => [ui.card, { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 84, opacity: busy ? 0.45 : pressed ? 0.75 : 1 }]}>
      <IconTile icon={name ? walletIdIcon(walletId) : Icons.wallet} />
      {/* The balance goes under the name when both do not fit. */}
      <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 }}>
        <View style={{ flexShrink: 1 }}>
          <Text style={ui.caption}>{caption}</Text>
          <Text style={[ui.body, { fontSize: 17, fontWeight: '600' }, !name && { color: C.muted }]}>{name ?? 'Choose wallet'}</Text>
        </View>
        {balance !== undefined && <Text style={[ui.body, { fontSize: 15, marginLeft: 'auto', color: C.muted }]}>{formatCentavos(balance)}</Text>}
      </View>
      <BulsaSymbol name={Icons.chevron} size={20} tintColor={C.muted} accessible={false} />
    </Pressable>;
  }
  function walletRow(wallet: (typeof choices)[number]) {
    const rowBase = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, minHeight: 64, borderRadius: SHAPE.chip };
    if (!wallet.configured) return <Pressable key={wallet.id} accessibilityRole="button" accessibilityLabel={`Set Up ${wallet.name}`} accessibilityState={{ disabled: busy }} disabled={busy}
      onPress={withInteractionSound(() => setUpWallet(wallet.id), 'open')}
      style={({ pressed }) => ({ ...rowBase, paddingVertical: 10, paddingLeft: 12, paddingRight: 14, borderWidth: 1, borderColor: C.track, backgroundColor: C.surface, opacity: busy ? 0.45 : pressed ? 0.75 : 1 })}>
      <IconTile icon={walletIdIcon(wallet.id)} />
      <Text style={[ui.body, { flex: 1, minWidth: 0, fontWeight: '600' }]}>{wallet.name}</Text>
      <View style={{ paddingVertical: 6, paddingHorizontal: 14, borderRadius: SHAPE.pill, ...raised(C) }}>
        <Text style={{ fontSize: 14, lineHeight: 20, fontWeight: '600', color: C.accent }}>Set up</Text>
      </View>
    </Pressable>;
    const current = wallet.id === (picker === 'from' ? from : to);
    const insufficient = picker === 'from' && BigInt(wallet.balanceCentavos) < requiredAmount;
    const disabled = busy || insufficient;
    const balance = formatCentavos(wallet.balanceCentavos);
    return <Pressable key={wallet.id} accessibilityRole="radio" accessibilityLabel={wallet.name} accessibilityValue={{ text: insufficient ? `${balance}, Not enough` : balance }}
      accessibilityState={{ checked: current, disabled }} disabled={disabled} onPress={withInteractionSound(() => choose(wallet.id), 'selection')}
      style={({ pressed }) => ({ ...rowBase, paddingVertical: current ? 9 : 10, paddingLeft: current ? 11 : 12, paddingRight: current ? 13 : 14, borderWidth: current ? 2 : 1, borderColor: current ? C.accent : C.track,
        backgroundColor: current ? C.selected : insufficient ? C.background : C.surface, opacity: busy ? 0.45 : pressed ? 0.75 : 1 })}>
      <IconTile icon={walletIdIcon(wallet.id)} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[ui.body, { fontWeight: '600' }, insufficient && { color: C.muted }]}>{wallet.name}</Text>
        <Text style={[ui.caption, !insufficient && { color: C.text }]}>{balance}</Text>
      </View>
      {insufficient && <View style={{ paddingVertical: 3, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1, borderColor: C.warning }}>
        <Text style={{ fontSize: 14, lineHeight: 20, fontWeight: '600', color: C.warning }}>Not enough</Text>
      </View>}
      {current ? <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}>
        <BulsaSymbol name={Icons.check} size={16} tintColor={C.onAccent} accessible={false} />
      </View> : <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: C.track }} />}
    </Pressable>;
  }
  const ready = !loading && !readError && !!data && !!balances;
  return <BulsaScreen key="transfer" header={<ScreenTop title="Transfer" disabled={busy} />} footer={ready ? <>
    {!!validation && <Text accessibilityLiveRegion="polite" style={ui.error}>{validation}</Text>}
    <BulsaButton title="Review Transfer" disabled={busy} onPress={prepare} />
  </> : undefined}>
    {!ready ? <ReadState loading={loading} error={readError} retry={() => void reload()} /> : <>
    {review && <CenteredPopup plain onClose={() => setReview(null)} busy={busy} footer={<>
      <BulsaButton title={busy ? 'Saving…' : 'Confirm Transfer'} disabled={busy} onPress={() => void confirm()} />
      <BulsaButton secondary title="Keep Editing" disabled={busy} onPress={() => setReview(null)} />
    </>}>
      <Text accessibilityRole="header" style={[ui.heading, { textAlign: 'center' }]}>Review</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}><IconTile icon={walletIdIcon(from)} /><Text style={[ui.body, { fontWeight: '600', flexShrink: 1 }]}>{names.get(from)}</Text></View>
        <View accessible accessibilityLabel="to"><BulsaSymbol name={arrowSymbol} size={20} tintColor={C.muted} accessible={false} /></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}><IconTile icon={walletIdIcon(to)} /><Text style={[ui.body, { fontWeight: '600', flexShrink: 1 }]}>{names.get(to)}</Text></View>
      </View>
      <View style={{ alignItems: 'center' }}><ReviewAmount centavos={review.record.amountCentavos} /></View>
      <View style={{ gap: 8 }}>
        {!!review.fee && <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <Text style={[ui.body, { color: C.muted, flexShrink: 1 }]}>Fee</Text><Text style={ui.body}>{formatCentavos(review.fee.amountCentavos)}</Text>
        </View>}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <Text style={[ui.body, { fontWeight: '600', flexShrink: 1 }]}>Total from {names.get(from)}</Text>
          <Text style={[ui.body, { fontWeight: '600' }]}>{formatCentavos(review.record.amountCentavos + (review.fee?.amountCentavos ?? 0))}</Text>
        </View>
      </View>
      <Divider />
      <View style={{ gap: 12 }}>
        {[from, to].map(walletId => <View key={walletId} style={balanceRow}>
          <Text style={{ fontSize: 16, lineHeight: 24, fontWeight: '500', color: C.text, flexShrink: 1 }}>{names.get(walletId)}</Text>
          <AmountTransition before={review.effects.before.wallets.find(w => w.id === walletId)!.balanceCentavos} after={review.effects.after.wallets.find(w => w.id === walletId)!.balanceCentavos} />
        </View>)}
        <View style={balanceRow}>
          <Text style={{ fontSize: 16, lineHeight: 24, fontWeight: '500', color: C.text, flexShrink: 1 }}>Total Budget</Text>
          <AmountTransition before={review.effects.before.totalCentavos} after={review.effects.after.totalCentavos} />
        </View>
      </View>
      <Text style={[ui.caption, { textAlign: 'center' }]}>{`${review.fee ? 'Fee counts as spending · ' : ''}${friendlyDate(displayDate(review.record.date))}`}</Text>
      {!!review.record.note && <Text style={[ui.caption, { textAlign: 'center' }]}>Note: {review.record.note}</Text>}
      {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
    </CenteredPopup>}
      <View style={{ gap: 10 }}>
        {walletCard('from')}
        {walletCard('to')}
        <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Swap wallets" accessibilityState={{ disabled: busy }} disabled={busy}
            onPress={withInteractionSound(() => setPair({ from: to, to: from }))} hitSlop={4}
            style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, backgroundColor: C.primary, /* A ring of the page, so the button cuts into both cards. */ boxShadow: `0px 0px 0px 5px ${C.background}`, alignItems: 'center', justifyContent: 'center', opacity: busy ? 0.45 : 1, transform: [{ scale: pressed ? 0.95 : 1 }] })}>
            <BulsaSymbol name={Icons.swap} size={24} tintColor={C.onPrimary} accessible={false} />
          </Pressable>
        </View>
      </View>
      {lastUsedPair && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <BulsaSymbol name={Icons.history} size={16} tintColor={C.muted} accessible={false} />
        <Text style={[ui.caption, { flexShrink: 1 }]}>Last used pair</Text>
      </View>}
      <AmountCard label="Amount" value={amount} onChangeText={setAmount} editable={!busy} footer={totalPreview !== null ? <View style={{ marginTop: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.track, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 8 }}>
        <Text style={[ui.caption, { flexShrink: 1 }]}>{names.get(from) ? `Total from ${names.get(from)}` : 'Total'}</Text>
        <Text style={[ui.caption, { color: C.text, fontWeight: '600' }]}>{formatCentavos(totalPreview)}</Text>
      </View> : undefined} />
      {/* Date, fee and note: one line each. The last two open into a field in their place. */}
      <View style={[ui.card, { paddingVertical: 2, gap: 0 }]}>
        <View style={{ minHeight: 54, paddingVertical: 5, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 }}>
          <Text style={[ui.body, { fontWeight: '500' }]}>Date</Text>
          <DateChip label="Date" value={date} onChange={setDate} disabled={busy} />
        </View>
        <Divider />
        {!showFee && <Chip kind="add" label="Transfer/Cash-out fee" disabled={busy} onPress={() => setShowFee(true)} style={addLine} />}
        {showFee && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 54, marginRight: -14 }}>
          <Text style={[ui.caption, { flex: 1, minWidth: 0 }]}>Transfer/Cash-out fee</Text>
          <Text accessible={false} style={[ui.body, { fontWeight: '600' }]}>₱</Text>
          <TextInput accessibilityLabel="Transfer/Cash-out fee" value={fee} onChangeText={text => { typingSound(fee, text); setFee(text); }} editable={!busy} autoFocus keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={C.muted}
            style={[{ minWidth: 64, maxWidth: '45%', minHeight: 48, paddingVertical: 0, textAlign: 'right', fontSize: 16, fontWeight: '600', color: C.text }]} />
          <Pressable accessibilityRole="button" accessibilityLabel="Remove fee" accessibilityState={{ disabled: busy }} disabled={busy} onPress={withInteractionSound(removeFee)}
            style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
            <BulsaSymbol name={Icons.close} size={20} tintColor={C.muted} accessible={false} />
          </Pressable>
        </View>}
        <Divider />
        {!showNote && <Chip kind="add" label="Add note" disabled={busy} onPress={() => setShowNote(true)} style={addLine} />}
        {showNote && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 54 }}>
          <Text style={ui.caption}>Note</Text>
          <TextInput accessibilityLabel="Note" value={note} onChangeText={text => { typingSound(note, text); setNote(text); }} editable={!busy} autoFocus multiline placeholderTextColor={C.muted}
            style={{ flex: 1, minWidth: 0, minHeight: 48, paddingVertical: 12, fontSize: 16, lineHeight: 24, color: C.text }} />
        </View>}
      </View>
    </>}
    {!!error && <><Text style={ui.error}>{error}</Text><BulsaButton secondary title="Refresh and Review Again" disabled={busy} onPress={() => { setReview(null); void reload(); }} /></>}
    {picker && <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType={reducedMotion ? 'none' : 'fade'} onRequestClose={busy ? closePicker : withInteractionSound(closePicker, 'close')}>
      <FitView><View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" disabled={busy} onPress={withInteractionSound(closePicker, 'close')} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.48)' }} />
        <View accessibilityViewIsModal style={{ width: '100%', maxWidth: 600, maxHeight: '85%', alignSelf: 'center', backgroundColor: C.surface, borderTopLeftRadius: SHAPE.sheet, borderTopRightRadius: SHAPE.sheet, paddingTop: 10, paddingHorizontal: 20, paddingBottom: 20 + insets.bottom, gap: 12 }}>
          <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: C.track }} />
          <Text accessibilityRole="header" style={[ui.heading, { paddingHorizontal: 4 }]}>{picker === 'from' ? 'Transfer from' : 'Transfer to'}</Text>
          {/* Keyed by side so the list remounts (and scrolls to the top) when switching From/To. */}
          <ScrollView key={picker} style={{ flexGrow: 0 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
            {loading || readError || !data || !balances ? <ReadState loading={loading} error={readError} retry={() => void reload()} /> : <>
              {!choices.length && <Text style={ui.body}>No other visible wallet is available. Add a wallet to record this transfer.</Text>}
              {choices.map(walletRow)}
              {textLink('+ Add wallet', addWallet, 'Add wallet')}
            </>}
          </ScrollView>
        </View>
      </View></FitView>
    </Modal>}
    {discardPopup}
  </BulsaScreen>;
}
