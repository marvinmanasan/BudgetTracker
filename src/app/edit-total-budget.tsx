import { typingSound, withInteractionSound } from '../services/feedback';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler, Pressable, Text, TextInput, View } from 'react-native';
import { CenteredPopup } from '../components/centered-popup';
import { showSavedMessage } from '../components/saved-toast';
import { useDiscardGuard } from '../hooks/use-discard-guard';
import { useLedger, useSaveAction } from '../hooks/use-ledger';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { useSafeRouter } from '../hooks/use-safe-router';
import { BulsaScreen } from '../components/bulsa-screen';
import { BulsaButton } from '../components/bulsa-button';
import { BulsaSymbol } from '../components/bulsa-symbol';
import { AmountCard, ChangeAmounts, Chip, ChipGrid, IconTile, Icons, InfoHint, SegmentedControl, type Segment, type SymbolName } from '../components/bulsa-ui';
import { BackButton, Field, ReadState, useUI } from '../components/bulsa-form';
import { MoneyReview } from '../components/money-review';
import { totalBudgetPreview, adjustmentTarget, staleTotalBudgetReview, type AdjustmentMode } from '../lib/total-budget';
import { newRecordId, parseBalance } from '../lib/form-money';
import { formatCentavos } from '../lib/money';
import { localDate } from '../lib/validation';
import { setTotalBudget } from '../storage/total-budget';

type WalletDraft = { walletId: string; amount: string };
type Validation = { field: 'amount' | 'wallets' | 'reason' | 'split'; message: string };
const REASONS = ['Recount', 'Forgot to record', 'Fee or interest', 'Other'] as const;
type ReasonChoice = typeof REASONS[number];
const MODES: Segment<AdjustmentMode>[] = [
  { value: 'add', label: 'Add', icon: Icons.plus },
  { value: 'subtract', label: 'Subtract', icon: Icons.minus },
  { value: 'exact', label: 'Set exact', icon: Icons.equals },
];
const AMOUNT_LABELS: Record<AdjustmentMode, string> = { add: 'Amount to add', subtract: 'Amount to subtract', exact: 'New total' };
const SPARKLE: SymbolName = { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' };
const money = (centavos: number) => formatCentavos(centavos);
/** Signed amount with a true minus sign, as in the drafts: "+₱200.00", "−₱52.00". */
const signed = (centavos: number) => centavos === 0 ? money(0) : `${centavos > 0 ? '+' : '−'}${money(Math.abs(centavos))}`;
/** Centavos as text the amount fields accept ("124.87"), without ₱ or commas. */
const inputText = (centavos: number) => `${Math.trunc(centavos / 100)}.${String(centavos % 100).padStart(2, '0')}`;
const walletIcon = (name: string) => name.trim().toLowerCase() === 'cash' ? Icons.cash : Icons.wallet;

/** Change to Total Budget the typed amount asks for, or null while the amount is not usable. */
function deltaFor(mode: AdjustmentMode, input: string, totalCentavos: number) {
  const amount = parseBalance(input);
  if (amount === null) return null;
  try {
    const delta = adjustmentTarget(totalCentavos, amount, mode) - totalCentavos;
    return Number.isSafeInteger(delta) ? delta : null;
  } catch {
    return null;
  }
}

/** Even split in centavos; the remainder goes to the last wallet. */
function evenSplit(magnitude: number, count: number) {
  const base = Math.floor(magnitude / count);
  return Array.from({ length: count }, (_, index) => index === count - 1 ? magnitude - base * (count - 1) : base);
}

export default function EditTotalBudget() {
  const router = useSafeRouter();
  const ui = useUI();
  const { colors: C } = useBulsaTheme();
  const { fontScale } = useResponsive();
  const { data, balances, loading, error: readError, reload } = useLedger();
  const { busy, error, run, clearError } = useSaveAction();
  const [target, setTarget] = useState('');
  const [mode, setMode] = useState<AdjustmentMode>('add');
  const [walletDrafts, setWalletDrafts] = useState<WalletDraft[]>([]);
  // Until the person changes the wallet choice, the only eligible wallet is picked for them.
  const [pickTouched, setPickTouched] = useState(false);
  // Portions follow an even split until the person types one.
  const [splitEdited, setSplitEdited] = useState(false);
  const [reasonChoice, setReasonChoice] = useState<ReasonChoice>('Recount');
  const [otherReason, setOtherReason] = useState('');
  const [validation, setValidation] = useState<Validation | null>(null);
  const [review, setReview] = useState<ReturnType<typeof totalBudgetPreview> | null>(null);
  const [id] = useState(() => newRecordId('total-correction'));
  const eligible = balances?.wallets.filter(w => w.included && w.configured) ?? [];
  const stale = error === staleTotalBudgetReview;
  const reason = reasonChoice === 'Other' ? otherReason.trim() : reasonChoice;
  // A chosen wallet that stopped being eligible (excluded or reset elsewhere) is dropped, so it can't block Review unseen.
  const keptDrafts = walletDrafts.filter(draft => eligible.some(wallet => wallet.id === draft.walletId));
  const picked = !pickTouched && !keptDrafts.length && eligible.length === 1;
  const baseDrafts = picked ? [{ walletId: eligible[0].id, amount: '' }] : keptDrafts;
  const delta = balances ? deltaFor(mode, target, balances.totalCentavos) : null;
  const magnitude = delta === null ? 0 : Math.abs(delta);
  // Prefill only when every wallet gets at least ₱0.01; otherwise leave the portions empty and let the split message guide.
  const even = baseDrafts.length > 1 && magnitude >= baseDrafts.length ? evenSplit(magnitude, baseDrafts.length) : null;
  const drafts = baseDrafts.length > 1 && !splitEdited
    ? baseDrafts.map((draft, index) => ({ ...draft, amount: even ? inputText(even[index]) : '' }))
    : baseDrafts;
  const portions = drafts.map(draft => parseBalance(draft.amount));
  const splitMatches = portions.every(value => value !== null && value > 0) && portions.reduce<number>((sum, value) => sum + (value ?? 0), 0) === magnitude;
  // Anything typed or chosen asks "Discard changes?" before leaving; a saved change leaves without asking.
  // Wallets count as changed only when they differ from the starting choice (the automatic pick, or none).
  const walletsChanged = pickTouched && drafts.map(draft => draft.walletId).join() !== (eligible.length === 1 ? eligible[0].id : '');
  const dirty = target !== '' || mode !== 'add' || walletsChanged || (splitEdited && drafts.some(draft => draft.amount !== ''))
    || reasonChoice !== 'Recount' || otherReason !== '';
  const { discardPopup, allowLeave } = useDiscardGuard(dirty, { busy });
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (busy) return true;
      if (review) { setReview(null); return true; } return false;
    }); return () => sub.remove();
  }, [busy, review]));
  function clearIssue(...fields: Validation['field'][]) {
    setValidation(issue => issue && fields.includes(issue.field) ? null : issue);
  }
  function chooseMode(option: AdjustmentMode) {
    if (option === mode) return;
    setMode(option);
    setTarget('');
    // Keep the chosen wallets (or the automatic pick) and the reason; clear the amounts.
    setWalletDrafts(keptDrafts.map(draft => ({ ...draft, amount: '' })));
    setSplitEdited(false);
    setValidation(null);
  }
  function toggleWallet(walletId: string) {
    setWalletDrafts(drafts.some(draft => draft.walletId === walletId)
      ? drafts.filter(draft => draft.walletId !== walletId)
      : [...drafts, { walletId, amount: '' }]);
    setPickTouched(true);
    setSplitEdited(false);
    clearIssue('wallets', 'split');
  }
  function editPortion(walletId: string, amount: string) {
    setWalletDrafts(drafts.map(item => item.walletId === walletId ? { ...item, amount } : item));
    setPickTouched(true);
    setSplitEdited(true);
    clearIssue('split');
  }
  function splitEvenly() {
    setSplitEdited(false);
    clearIssue('split');
  }
  function chooseReason(choice: ReasonChoice) {
    setReasonChoice(choice);
    clearIssue('reason');
  }
  function refreshReview() {
    setReview(null);
    setWalletDrafts([]);
    setPickTouched(false);
    setSplitEdited(false);
    setValidation(null);
    clearError();
    void reload();
  }
  function prepare() {
    if (!data || !balances || loading || stale) return;
    const amount = parseBalance(target);
    if (amount === null) {
      setValidation({ field: 'amount', message: mode === 'exact'
        ? 'Enter a balance with up to two decimal places. Zero and negative values are allowed.'
        : 'Enter an amount above zero with up to two decimal places.' });
      return;
    }
    let nextTotal: number;
    try {
      nextTotal = adjustmentTarget(balances.totalCentavos, amount, mode);
    } catch (cause) {
      setValidation({ field: 'amount', message: cause instanceof Error ? cause.message : 'Check the amount.' });
      return;
    }
    if (!drafts.length || drafts.some(draft => !eligible.some(wallet => wallet.id === draft.walletId))) {
      setValidation({ field: 'wallets', message: 'Choose at least one included wallet with a starting balance.' });
      return;
    }
    if (!reason.trim()) {
      setValidation({ field: 'reason', message: 'Enter a reason for this correction.' });
      return;
    }
    try {
      const selection = drafts.length === 1 ? drafts[0].walletId : drafts.map(draft => ({
        walletId: draft.walletId,
        amountCentavos: nextTotal === balances.totalCentavos ? 0 : parseBalance(draft.amount) ?? NaN,
      }));
      setReview(totalBudgetPreview(data, selection, nextTotal));
      setValidation(null);
      clearError();
    } catch (cause) {
      setValidation({ field: drafts.length > 1 ? 'split' : 'amount', message: cause instanceof Error ? cause.message : 'Check your fields.' });
    }
  }
  async function save() {
    if (!review || stale || !review.deltaCentavos) return;
    const selection = review.adjustments.length === 1 ? { walletId: review.adjustments[0].walletId } : {
      splits: review.adjustments.map(({ walletId, deltaCentavos }) => ({ walletId, amountCentavos: Math.abs(deltaCentavos) })),
    };
    const saved = await run(() => setTotalBudget({ id, ...selection, targetCentavos: review.after.totalCentavos, reason, date: localDate() }, review.signature));
    if (saved) {
      setReview(null);
      allowLeave();
      showSavedMessage('Total Budget updated.');
      leave();
    }
  }
  // Opened from Wallets: go back to it. With no screen to go back to, show the existing Wallets tab
  // instead of opening a second copy of the tab bar.
  function leave() {
    if (router.canGoBack()) router.back();
    else router.goToTab('/wallets');
  }
  const ready = !!balances && eligible.length > 0;
  const footer = !ready ? undefined : stale
    ? <BulsaButton secondary title="Refresh and Review Again" disabled={busy || loading} onPress={refreshReview} />
    : <BulsaButton title="Review Change" disabled={busy || loading} onPress={prepare} />;
  const portionWidth = Math.ceil(104 * Math.min(2, fontScale));
  return <BulsaScreen header={<BackButton disabled={busy} />} footer={footer}>
    {(!data && loading) || readError ? <ReadState loading={loading} error={readError} retry={() => void reload()} /> : !balances ? null : <>
    {review && <CenteredPopup plain onClose={() => setReview(null)} busy={busy} footer={<>
      {review.deltaCentavos === 0 ? null : stale
        ? <BulsaButton title="Refresh and Review Again" disabled={busy} onPress={refreshReview} />
        : <BulsaButton title={busy ? 'Saving…' : 'Confirm'} disabled={busy} onPress={() => void save()} />}
      <BulsaButton secondary title="Keep Editing" disabled={busy} onPress={() => setReview(null)} />
    </>}>
      <View style={{ alignItems: 'center', gap: 4 }}>
        <Text accessibilityRole="header" style={[ui.heading, { textAlign: 'center' }]}>Review</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}
          style={{ fontSize: 36, lineHeight: 44, fontWeight: '700', color: review.deltaCentavos < 0 ? C.warning : review.deltaCentavos > 0 ? C.income : C.text }}>
          {signed(review.deltaCentavos)}
        </Text>
        <Text style={[ui.caption, { textAlign: 'center' }]}>{`${reason} · Today`}</Text>
      </View>
      <MoneyReview before={review.before} after={review.after} walletIds={review.adjustments.map(adjustment => adjustment.walletId)}
        negativeExplanation={(wallet, previousBalance) => `${wallet.name} would ${previousBalance < 0 ? 'remain' : 'fall'} below zero after this adjustment.`} />
      {review.deltaCentavos === 0 && <Text style={ui.body}>Total Budget already matches. No adjustment will be recorded.</Text>}
      {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
    </CenteredPopup>}
    <View accessible accessibilityLabel={`Total Budget, ${money(balances.totalCentavos)}`}
      style={{ backgroundColor: C.summary, borderRadius: 20, paddingVertical: 16, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text accessibilityRole="header" style={{ fontSize: 14, lineHeight: 21, fontWeight: '500', color: C.summaryMuted }}>Total Budget</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ fontSize: 32, lineHeight: 40, fontWeight: '700', color: C.onSummary }}>{money(balances.totalCentavos)}</Text>
      </View>
      <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(248,237,228,0.14)', alignItems: 'center', justifyContent: 'center' }}>
        <BulsaSymbol name={Icons.wallet} size={20} tintColor={C.summaryMuted} accessible={false} />
      </View>
    </View>
    {!eligible.length ? <><Text style={ui.body}>Set a starting balance and include a wallet before correcting Total Budget.</Text><BulsaButton title="Manage Wallets" onPress={leave} /></> : <>
      <SegmentedControl label="Adjustment type" options={MODES} value={mode} onChange={chooseMode} disabled={busy} />
      {/* Set exact keeps a keyboard with a minus key: zero and negative totals are allowed there. */}
      <AmountCard keyboardType={mode === 'exact' ? 'numbers-and-punctuation' : 'decimal-pad'} label={AMOUNT_LABELS[mode]} value={target} editable={!busy}
        onChangeText={value => { setTarget(value); clearIssue('amount', 'split'); }}
        issue={validation?.field === 'amount' ? validation.message : undefined}
        footer={mode === 'exact' && delta !== null ? <View style={{ alignSelf: 'flex-start', marginTop: 8, paddingVertical: 3, paddingHorizontal: 10, borderRadius: 10, backgroundColor: C.soft }}>
          <Text style={{ fontSize: 14, lineHeight: 21, fontWeight: '500', color: delta < 0 ? C.warning : delta > 0 ? C.income : C.muted }}>{`${signed(delta)} from current`}</Text>
        </View> : undefined} />
      <View style={{ gap: 10 }}>
        <Text accessibilityRole="header" style={ui.heading}>Which wallet?</Text>
        {validation?.field === 'wallets' && <Text accessibilityLiveRegion="polite" style={ui.error}>{validation.message}</Text>}
        {eligible.map(wallet => {
          const index = drafts.findIndex(item => item.walletId === wallet.id);
          const draft = index < 0 ? undefined : drafts[index];
          const multi = drafts.length > 1;
          const portion = !draft || delta === null || delta === 0 ? null : multi ? portions[index] : magnitude;
          const changed = portion === null || portion <= 0 || delta === null ? null : wallet.balanceCentavos + (delta < 0 ? -portion : portion);
          // Past the largest amount Bulsa supports, keep showing the current balance; Review explains it.
          const after = changed !== null && Number.isSafeInteger(changed) ? changed : null;
          return <View key={wallet.id} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, borderRadius: 20, backgroundColor: draft ? C.selected : C.surface,
              borderWidth: draft ? 2 : 1, borderColor: draft ? C.accent : C.track, paddingVertical: draft ? 12 : 13, paddingHorizontal: draft ? 14 : 15 }}>
              <Pressable accessibilityRole="checkbox" accessibilityLabel={wallet.name} accessibilityHint={wallet.hidden ? 'Hidden wallet' : undefined}
                accessibilityState={{ checked: !!draft, disabled: busy }} disabled={busy} onPress={withInteractionSound(() => toggleWallet(wallet.id), 'selection')}
                style={({ pressed }) => ({ flexGrow: 1, flexBasis: 160, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.75 : 1 })}>
                <View>
                  <IconTile icon={walletIcon(wallet.name)} />
                  {!!draft && <View style={{ position: 'absolute', top: -5, right: -5, width: 18, height: 18, borderRadius: 9, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}>
                    <BulsaSymbol name={Icons.check} size={12} tintColor={C.onAccent} accessible={false} />
                  </View>}
                </View>
                <View style={{ flex: 1, minWidth: 0, flexDirection: multi ? 'column' : 'row', flexWrap: 'wrap', alignItems: multi ? 'flex-start' : 'center', columnGap: 8 }}>
                  <Text style={{ flexShrink: 1, fontSize: 16, lineHeight: 24, fontWeight: '600', color: C.text }}>{wallet.name}{wallet.hidden ? <Text style={{ fontWeight: '400', color: C.muted }}> · Hidden</Text> : null}</Text>
                  {after === null
                    ? <Text style={{ marginLeft: multi ? 0 : 'auto', flexShrink: 1, fontSize: multi ? 13 : 14, lineHeight: multi ? 20 : 21, color: C.muted }}>{money(wallet.balanceCentavos)}</Text>
                    : <ChangeAmounts fontSize={multi ? 13 : 14} align={multi ? 'start' : 'end'} before={money(wallet.balanceCentavos)} after={money(after)} afterColor={after < 0 ? C.warning : undefined} />}
                </View>
              </Pressable>
              {!!draft && multi && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44, width: portionWidth, maxWidth: '100%', paddingHorizontal: 10, backgroundColor: C.surface, borderWidth: 1, borderColor: C.accent, borderRadius: 12 }}>
                <Text accessible={false} style={{ fontSize: 16, fontWeight: '600', color: C.text }}>₱</Text>
                <TextInput accessibilityLabel={`${wallet.name} portion`} value={draft.amount} placeholder="0.00" placeholderTextColor={C.muted}
                  keyboardType="decimal-pad" editable={!busy} onChangeText={amount => { typingSound(draft.amount, amount); editPortion(wallet.id, amount); }}
                  style={{ flex: 1, minWidth: 0, paddingVertical: 6, fontSize: 16, fontWeight: '600', color: C.text }} />
              </View>}
            </View>
            {!!draft && picked && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 4 }}>
              <BulsaSymbol name={SPARKLE} size={16} tintColor={C.accent} accessible={false} />
              <Text style={[ui.caption, { flexShrink: 1 }]}>Picked for you</Text>
            </View>}
          </View>;
        })}
        {drafts.length > 1 && magnitude > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 }}>
          <View accessible accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
            <BulsaSymbol name={Icons.select} size={18} tintColor={splitMatches ? C.income : C.warning} accessible={false} />
            <Text style={{ flexShrink: 1, fontSize: 14, lineHeight: 21, fontWeight: '500', color: splitMatches ? C.income : C.warning }}>{`Split must equal ${money(magnitude)}`}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Split evenly" disabled={busy} onPress={withInteractionSound(splitEvenly)}
            style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', paddingHorizontal: 4, opacity: pressed || busy ? 0.6 : 1 })}>
            <Text style={{ fontSize: 14, fontWeight: '500', color: C.accent, textDecorationLine: 'underline' }}>Split evenly</Text>
          </Pressable>
        </View>}
        {validation?.field === 'split' && <Text accessibilityLiveRegion="polite" style={ui.error}>{validation.message}</Text>}
      </View>
      <View style={{ gap: 10 }}>
        <Text accessibilityRole="header" style={ui.heading}>Reason</Text>
        <ChipGrid max={2} minItemWidth={120}>
          {REASONS.map(choice => <Chip key={choice} label={choice} selected={reasonChoice === choice} disabled={busy} onPress={() => chooseReason(choice)} style={{ width: '100%' }} />)}
        </ChipGrid>
        {reasonChoice === 'Other' && <Field label="Other reason" value={otherReason} onChangeText={value => { setOtherReason(value); clearIssue('reason'); }}
          issue={validation?.field === 'reason' ? validation.message : undefined} editable={!busy} autoFocus />}
      </View>
      <InfoHint text="Not income or spending" />
    </>}
    </>}
    {!review && !!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
    {discardPopup}
  </BulsaScreen>;
}
