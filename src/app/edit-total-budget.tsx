import { CenteredPopup } from '../components/centered-popup';
import { useRouter, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler, Text, View } from 'react-native';
import { useLedger, useSaveAction } from '../hooks/use-ledger';
import { BulsaScreen } from '../components/bulsa-screen';
import { BulsaButton } from '../components/bulsa-button';
import { BackButton, Field, ReadState, useUI } from '../components/bulsa-form';
import { MoneyReview } from '../components/money-review';
import { totalBudgetPreview, adjustmentTarget, staleTotalBudgetReview, type AdjustmentMode } from '../lib/total-budget';
import { newRecordId, parseBalance } from '../lib/form-money';
import { formatCentavos } from '../lib/money';
import { localDate } from '../lib/validation';
import { setTotalBudget } from '../storage/total-budget';

type WalletDraft = { walletId: string; amount: string };
type Validation = { field: 'amount' | 'wallets' | 'reason' | 'split'; message: string };

function splitHint(mode: AdjustmentMode, input: string, totalCentavos: number) {
  const amount = parseBalance(input);
  if (amount === null) return '';
  try {
    const target = adjustmentTarget(totalCentavos, amount, mode);
    const delta = target - totalCentavos;
    if (!Number.isSafeInteger(delta) || delta === 0) return '';
    return `Split ${formatCentavos(Math.abs(delta))} to ${delta > 0 ? 'add' : 'subtract'} across the selected wallets.`;
  } catch {
    return '';
  }
}

export default function EditTotalBudget() {
  const router = useRouter();
  const ui = useUI();
  const { data, balances, loading, error: readError, reload } = useLedger();
  const { busy, error, run, clearError } = useSaveAction();
  const [target, setTarget] = useState('');
  const [mode, setMode] = useState<AdjustmentMode>('add');
  const [walletDrafts, setWalletDrafts] = useState<WalletDraft[]>([]);
  const [reason, setReason] = useState('');
  const [validation, setValidation] = useState<Validation | null>(null);
  const [review, setReview] = useState<ReturnType<typeof totalBudgetPreview> | null>(null);
  const [id] = useState(() => newRecordId('total-correction'));
  const eligible = balances?.wallets.filter(w => w.included && w.configured) ?? [];
  const stale = error === staleTotalBudgetReview;
  const amountLabel = mode === 'exact' ? 'New Total Budget (PHP)' : mode === 'add' ? 'Amount to Add (PHP)' : 'Amount to Subtract (PHP)';
  const splitInstruction = walletDrafts.length > 1 && balances ? splitHint(mode, target, balances.totalCentavos) : '';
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
    setWalletDrafts(drafts => drafts.map(draft => ({ ...draft, amount: '' })));
    setValidation(null);
  }
  function toggleWallet(walletId: string) {
    setWalletDrafts(drafts => drafts.some(draft => draft.walletId === walletId)
      ? drafts.filter(draft => draft.walletId !== walletId)
      : [...drafts, { walletId, amount: '' }]);
    clearIssue('wallets', 'split');
  }
  function refreshReview() {
    setReview(null);
    setWalletDrafts([]);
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
    if (!walletDrafts.length || walletDrafts.some(draft => !eligible.some(wallet => wallet.id === draft.walletId))) {
      setValidation({ field: 'wallets', message: 'Choose at least one included wallet with a starting balance.' });
      return;
    }
    if (!reason.trim()) {
      setValidation({ field: 'reason', message: 'Enter a reason for this correction.' });
      return;
    }
    try {
      const selection = walletDrafts.length === 1 ? walletDrafts[0].walletId : walletDrafts.map(draft => ({
        walletId: draft.walletId,
        amountCentavos: nextTotal === balances.totalCentavos ? 0 : parseBalance(draft.amount) ?? NaN,
      }));
      setReview(totalBudgetPreview(data, selection, nextTotal));
      setValidation(null);
      clearError();
    } catch (cause) {
      setValidation({ field: walletDrafts.length > 1 ? 'split' : 'amount', message: cause instanceof Error ? cause.message : 'Check your fields.' });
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
      if (router.canGoBack()) router.back();
      else router.replace('/wallets');
    }
  }
  return <BulsaScreen header={<BackButton disabled={busy} />}>
    <Text style={ui.title}>{'Edit Total Budget'}</Text>
    {(!data && loading) || readError ? <ReadState loading={loading} error={readError} retry={() => void reload()} /> : !balances ? null : <>
    {review && <CenteredPopup onClose={() => setReview(null)} busy={busy}><Text style={ui.title}>Review Total Budget</Text>
      <MoneyReview before={review.before} after={review.after} walletIds={review.adjustments.map(adjustment => adjustment.walletId)}
        negativeExplanation={(wallet, previousBalance) => `${wallet.name} would ${previousBalance < 0 ? 'remain' : 'fall'} below zero after this adjustment.`} />
      <Text style={ui.body}>Adjustment Amount: {formatCentavos(review.deltaCentavos)}</Text><Text style={ui.body}>Reason: {reason}</Text>
      <Text style={ui.caption}>Only the selected wallets change. This is not income or spending.</Text>
      {review.deltaCentavos === 0 ? <Text style={ui.body}>Total Budget already matches. No adjustment will be recorded.</Text> : stale
        ? <BulsaButton title="Refresh and Review Again" disabled={busy} onPress={refreshReview} />
        : <BulsaButton title={busy ? 'Saving…' : 'Confirm Adjustment'} disabled={busy} onPress={() => void save()} />}
      {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
      <BulsaButton secondary title="Keep Editing" disabled={busy} onPress={() => setReview(null)} />
    </CenteredPopup>}
    <>
      <Text style={ui.body}>Current Total Budget: {formatCentavos(balances.totalCentavos)}</Text>
      {!eligible.length ? <><Text style={ui.body}>Set a starting balance and include a wallet before correcting Total Budget.</Text><BulsaButton title="Manage Wallets" onPress={() => router.push('/wallets')} /></> : <>
        <View style={ui.row}>{(['add', 'subtract', 'exact'] as const).map(option => <BulsaButton key={option} secondary selected={mode === option} title={option === 'add' ? 'Add Amount' : option === 'subtract' ? 'Subtract Amount' : 'Set Exact Total Budget'} disabled={busy} onPress={() => chooseMode(option)} />)}</View>
        <Field label={amountLabel} value={target} onChangeText={value => { setTarget(value); clearIssue('amount', 'split'); }}
          issue={validation?.field === 'amount' ? validation.message : undefined} placeholder="0.00" keyboardType="numbers-and-punctuation" editable={!busy} />
        <Text style={ui.caption}>Correct your recorded balance here. To record money received or spent, use Add Income or Add Expense.</Text>
        <Text style={ui.heading}>Wallets to Adjust</Text>
        <Text style={ui.caption}>Choose one wallet for the full adjustment, or choose several and enter a portion for each.</Text>
        {!!splitInstruction && <Text style={ui.caption}>{splitInstruction}</Text>}
        {validation?.field === 'wallets' && <Text accessibilityLiveRegion="polite" style={ui.error}>{validation.message}</Text>}
        {eligible.map(wallet => {
          const draft = walletDrafts.find(item => item.walletId === wallet.id);
          return <View key={wallet.id} style={draft ? ui.soft : ui.card}>
            <BulsaButton secondary={!draft} selected={!!draft} title={wallet.name + (wallet.hidden ? ' · Hidden' : '') + (draft ? ' · Selected' : '')}
              disabled={busy} onPress={() => toggleWallet(wallet.id)} />
            <Text style={ui.caption}>{formatCentavos(wallet.balanceCentavos)} · Included in Total Budget</Text>
            {draft && walletDrafts.length > 1 && <Field grouped label={`Amount for ${wallet.name} (PHP)`} value={draft.amount}
              placeholder="0.00" keyboardType="decimal-pad" editable={!busy} onChangeText={amount => {
                setWalletDrafts(drafts => drafts.map(item => item.walletId === wallet.id ? { ...item, amount } : item));
                clearIssue('split');
              }} />}
          </View>;
        })}
        {validation?.field === 'split' && <Text accessibilityLiveRegion="polite" style={ui.error}>{validation.message}</Text>}
        <Field label="Reason" value={reason} onChangeText={value => { setReason(value); clearIssue('reason'); }}
          issue={validation?.field === 'reason' ? validation.message : undefined} editable={!busy} multiline />
        <Text style={ui.caption}>Your spending limits and savings stay unchanged.</Text>
        {stale ? <BulsaButton secondary title="Refresh and Review Again" disabled={busy || loading} onPress={refreshReview} />
          : <BulsaButton title="Review Change" disabled={busy || loading} onPress={prepare} />}
      </>}
    </>
    </>}
    {!review && !!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
  </BulsaScreen>;
}
