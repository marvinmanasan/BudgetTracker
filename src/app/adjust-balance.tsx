import { CenteredPopup } from '../components/centered-popup';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler, Text, View } from 'react-native';
import { BulsaScreen } from '../components/bulsa-screen';
import { BackButton, Field, ReadState, useUI } from '../components/bulsa-form';
import { BulsaButton } from '../components/bulsa-button';
import { BulsaSymbol } from '../components/bulsa-symbol';
import { AmountCard, ChangeAmounts, Chip, IconTile, Icons, InfoHint, walletIdIcon } from '../components/bulsa-ui';
import { showSavedMessage } from '../components/saved-toast';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useDiscardGuard } from '../hooks/use-discard-guard';
import { useLedger, useSaveAction } from '../hooks/use-ledger';
import { adjustmentPreview, balanceEffectsSignature } from '../lib/editing';
import { newRecordId, parseBalance } from '../lib/form-money';
import { formatCentavos } from '../lib/money';
import { localDate } from '../lib/validation';
import { adjustWallet } from '../storage/wallets';

// Adjust Balance (2026-12 redesign, "Adjust balance" draft): wallet row with the recorded balance,
// a big actual-balance field with a live difference, one-tap reason chips (Other types its own),
// and the Review button pinned at the bottom. The review popup matches Review Expense.
const ADJUST_REASONS = ['Forgot to record', 'Counted my cash', 'Bank fee', 'Interest', 'Other'] as const;
type Reason = typeof ADJUST_REASONS[number];
type Issue = { field: 'amount' | 'reason' | 'other'; message: string };

export default function AdjustBalance() {
  const router = useRouter();
  const ui = useUI();
  const { colors: C } = useBulsaTheme();
  const { wallet: walletId } = useLocalSearchParams<{ wallet?: string }>();
  const { data, balances, loading, error: readError, reload } = useLedger();
  const { busy, error, run } = useSaveAction();
  const [id] = useState(() => newRecordId('adjustment'));
  const [target, setTarget] = useState('');
  const [choice, setChoice] = useState<Reason>('Counted my cash');
  const [otherReason, setOtherReason] = useState('');
  const [issue, setIssue] = useState<Issue | null>(null);
  const [review, setReview] = useState<ReturnType<typeof adjustmentPreview> | null>(null);
  const wallet = balances?.wallets.find(w => w.id === walletId);
  const reason = choice === 'Other' ? otherReason.trim() : choice;
  // A typed balance or reason, or another reason chip, asks before leaving; a saved adjustment leaves without asking.
  const { discardPopup, allowLeave } = useDiscardGuard(target !== '' || choice !== 'Counted my cash' || otherReason !== '', { busy });
  useFocusEffect(useCallback(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (busy) return true;
      if (review) { setReview(null); return true; }
      return false;
    });
    return () => listener.remove();
  }, [busy, review]));
  function prepare() {
    if (!data || !walletId) { setIssue({ field: 'amount', message: 'Wallet not found.' }); return; }
    const amount = parseBalance(target);
    if (amount === null) { setIssue({ field: 'amount', message: 'Enter the actual balance, up to two decimals. Zero and negative are allowed.' }); return; }
    if (!reason) { setIssue({ field: 'other', message: 'Type a reason.' }); return; }
    try { setReview(adjustmentPreview(data, walletId, amount)); setIssue(null); }
    catch (cause) { setIssue({ field: 'amount', message: cause instanceof Error ? cause.message : 'Check the balance.' }); }
  }
  function refreshBalance() {
    setReview(null);
    void reload();
  }
  async function confirm() {
    if (!review || !walletId) return;
    const saved = await run(() => adjustWallet({ id, walletId, targetCentavos: parseBalance(target)!, reason, date: localDate(), expectedBalanceCentavos: review.currentCentavos, expectedPreviewSignature: balanceEffectsSignature(review) }));
    if (saved) {
      allowLeave();
      showSavedMessage('Balance adjusted.');
      router.back();
    }
  }

  // Live difference under the amount: "₱12.00 less than recorded" / "₱5.00 more than recorded".
  const typed = parseBalance(target);
  const gap = wallet && typed !== null ? typed - wallet.balanceCentavos : null;
  // Past the largest amount Bulsa supports there is no difference to show; Review explains it.
  const difference = gap !== null && Number.isSafeInteger(gap) ? gap : null;
  const differenceLine = difference === null ? null : difference === 0
    ? <Text style={ui.caption}>Same as recorded</Text>
    : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <BulsaSymbol name={difference < 0 ? Icons.down : Icons.up} size={16} tintColor={difference < 0 ? C.warning : C.income} accessible={false} />
      <Text accessibilityLiveRegion="polite" style={{ flexShrink: 1, fontSize: 14, lineHeight: 21, fontWeight: '600', color: difference < 0 ? C.warning : C.income }}>
        {`${formatCentavos(Math.abs(difference))} ${difference < 0 ? 'less' : 'more'} than recorded`}
      </Text>
    </View>;
  const changeRow = (label: string, before: number, after: number) => <View key={label} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 2 }}>
    <Text style={{ flexShrink: 1, fontSize: 15, lineHeight: 22, fontWeight: '500', color: C.text }}>{label}</Text>
    <ChangeAmounts before={formatCentavos(before)} after={formatCentavos(after)} afterColor={after < 0 ? C.warning : undefined} />
  </View>;
  const ready = !!wallet?.configured && !readError && !(!data && loading);

  return <BulsaScreen header={<BackButton disabled={busy} />}
    footer={ready ? <BulsaButton title="Review Adjustment" disabled={busy} onPress={prepare} /> : undefined}>
    <Text accessibilityRole="header" style={ui.title}>Adjust Balance</Text>
    {(!data && loading) || readError ? <ReadState loading={loading} error={readError} retry={() => void reload()} /> : !wallet?.configured ? <Text style={ui.body}>Set this wallet’s starting balance first.</Text> : <>
      {/* Wallet row: the recorded amount sits right, and drops under the name when space runs out. */}
      <View style={{ backgroundColor: C.surface, borderRadius: 20, minHeight: 64, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconTile icon={walletIdIcon(wallet.id)} />
        <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 }}>
          <Text style={{ flexShrink: 1, fontSize: 16, lineHeight: 24, fontWeight: '600', color: C.text }}>{wallet.name}</Text>
          <View style={{ marginLeft: 'auto', alignItems: 'flex-end' }}>
            <Text style={{ fontSize: 13, lineHeight: 18, color: C.muted }}>Recorded</Text>
            <Text style={{ fontSize: 16, lineHeight: 24, fontWeight: '600', color: wallet.balanceCentavos < 0 ? C.warning : C.text }}>{formatCentavos(wallet.balanceCentavos)}</Text>
          </View>
        </View>
      </View>

      <AmountCard label="Actual balance" emphasis value={target} editable={!busy} keyboardType="numbers-and-punctuation"
        onChangeText={value => { setTarget(value); if (issue?.field === 'amount') setIssue(null); }}
        issue={issue?.field === 'amount' ? issue.message : undefined} footer={differenceLine} />

      <View style={{ gap: 10 }}>
        <Text accessibilityRole="header" style={{ fontSize: 16, lineHeight: 24, fontWeight: '600', color: C.text }}>Reason</Text>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {ADJUST_REASONS.map(option => <Chip key={option} label={option} kind={option === 'Other' && choice !== 'Other' ? 'add' : 'choice'}
            selected={choice === option} disabled={busy} onPress={() => { setChoice(option); if (issue?.field === 'other') setIssue(null); }} />)}
        </View>
        {choice === 'Other' && <Field label="Other reason" value={otherReason} autoFocus editable={!busy}
          onChangeText={value => { setOtherReason(value); if (issue?.field === 'other') setIssue(null); }}
          issue={issue?.field === 'other' ? issue.message : undefined} />}
      </View>
      <InfoHint text="Not income or spending. Record those separately." />

      {review && <CenteredPopup plain onClose={() => setReview(null)} busy={busy} footer={<>
        {review.deltaCentavos !== 0 && <BulsaButton disabled={busy} title={busy ? 'Saving…' : 'Confirm Adjustment'} onPress={() => void confirm()} />}
        {!!error && <BulsaButton secondary title="Refresh Balance" disabled={busy} onPress={refreshBalance} />}
        <BulsaButton secondary disabled={busy} title="Keep Editing" onPress={() => setReview(null)} />
      </>}>
        <View style={{ alignItems: 'center', gap: 8 }}>
          <IconTile icon={Icons.scale} size={48} />
          <Text accessibilityRole="header" style={[ui.heading, { textAlign: 'center' }]}>Review Adjustment</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}
            style={{ fontSize: 36, lineHeight: 44, fontWeight: '700', color: review.deltaCentavos < 0 ? C.warning : review.deltaCentavos > 0 ? C.income : C.text }}>
            {`${review.deltaCentavos < 0 ? '−' : review.deltaCentavos > 0 ? '+' : ''}${formatCentavos(Math.abs(review.deltaCentavos))}`}
          </Text>
          <Text style={[ui.caption, { textAlign: 'center' }]}>{`${reason} · ${wallet.name} · Today`}</Text>
        </View>
        <View style={{ height: 1, backgroundColor: C.track }} />
        <View style={{ gap: 10 }}>
          {changeRow(wallet.name, review.currentCentavos, review.currentCentavos + review.deltaCentavos)}
          {changeRow('Total Budget', review.before.totalCentavos, review.after.totalCentavos)}
        </View>
        <Text style={[ui.caption, { textAlign: 'center' }]}>{review.deltaCentavos === 0 ? 'Balance already matches. Nothing to record.' : 'Saved in history. Not income or spending.'}</Text>
        {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
      </CenteredPopup>}
    </>}
    {!!error && !review && <><Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text><BulsaButton secondary title="Refresh Balance" disabled={busy} onPress={refreshBalance} /></>}
    {discardPopup}
  </BulsaScreen>;
}
