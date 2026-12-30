import { useCanGoBack, useRouter, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler, Text, View } from 'react-native';
import { BulsaScreen } from './bulsa-screen';
import { BackButton, Field, ReadState, useUI } from './bulsa-form';
import { BulsaButton } from './bulsa-button';
import { AmountCard, Chip, DateChip, Icons } from './bulsa-ui';
import { useSaveAction } from '../hooks/use-ledger';
import { useDiscardGuard } from '../hooks/use-discard-guard';
import { showSavedMessage } from './saved-toast';
import { newRecordId } from '../lib/form-money';
import { parseAmountToCentavos } from '../lib/money';
import { centavosInput } from '../lib/editing';
import { displayDate, parseDisplayDate } from '../lib/display-date';
import { localDate } from '../lib/validation';
import { shortPesos } from '../lib/alkansya';
import { showSaved } from '../hooks/daily-store';
import { savingsResource } from '../hooks/use-savings';
import { recordSavingsContributionWithState, saveSavingsGoalWithState, type SavingsGoal } from '../storage/savings';

// Record savings (Budgets-RecordSavings draft): amount, date chip, optional note, Save.
// The goal form uses the same minimal style: name, target amount, optional target date.
export function SavingsForm({ initial, contribution = false, loading, readError, retry }: { initial?: SavingsGoal; contribution?: boolean; loading: boolean; readError: string; retry: () => void }) {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const ui = useUI();
  const [original] = useState(initial);
  const [title, setTitle] = useState(original?.title ?? '');
  const [amount, setAmount] = useState(contribution ? '' : original ? centavosInput(original.targetCentavos) : '');
  const [date, setDate] = useState(() => displayDate(localDate()));
  const [note, setNote] = useState(''), [validation, setValidation] = useState('');
  const [id] = useState(() => newRecordId('savings'));
  const [newGoalId] = useState(() => newRecordId('goal'));
  const [deadline, setDeadline] = useState(original?.deadline ? displayDate(original.deadline) : '');
  const [showNote, setShowNote] = useState(false);
  const [showDeadline, setShowDeadline] = useState(!!original?.deadline);
  // The form as it opened. Leaving with anything typed asks "Discard changes?" first.
  const [baseline] = useState(() => ({ title, amount, date, note, deadline }));
  const { busy, error, run, clearError } = useSaveAction();
  // The ipon's amount is set when it starts, one without a target shows none, and a broken alkansya keeps the target it reached.
  const fixedTarget = contribution || !original ? '' : original.plan === 'any' ? 'none' : original.kind === 'ipon' ? 'The 52 weeks always make this amount.' : original.brokenOn ? 'Open this alkansya again on Savings to change its target.' : '';
  // A save for an ipon counts on the day it is made.
  const todayOnly = contribution && original?.plan === 'any';
  const blocked = busy || loading || !!readError;
  const dirty = title !== baseline.title || amount !== baseline.amount || date !== baseline.date || note !== baseline.note || deadline !== baseline.deadline;
  const { discardPopup, allowLeave } = useDiscardGuard(dirty, { busy });
  useFocusEffect(useCallback(() => { const sub = BackHandler.addEventListener('hardwareBackPress', () => busy); return () => sub.remove(); }, [busy]));
  // An edit clears the messages about the earlier values.
  function clearMessages() { setValidation(''); clearError(); }
  async function save() {
    const cents = parseAmountToCentavos(amount);
    if (cents === null) { setValidation('Enter an amount above zero with up to two decimal places.'); return; }
    if (!contribution && !title.trim()) { setValidation('Enter a goal name.'); return; }
    let iso = '';
    try { if (contribution) iso = parseDisplayDate(date); }
    catch (cause) { setValidation((cause as Error).message); return; }
    let deadlineDate: string | null = null;
    try { if (!contribution && deadline.trim()) deadlineDate = parseDisplayDate(deadline); }
    catch (cause) { setValidation((cause as Error).message); return; }
    setValidation('');
    const saved = await run(async () => showSaved(savingsResource, await (contribution
      ? recordSavingsContributionWithState({ id, goalId: original!.id, amountCentavos: cents, date: todayOnly ? localDate() : iso, note })
      : saveSavingsGoalWithState({ id: original?.id ?? newGoalId, title: title.trim(), targetCentavos: cents, ...((deadlineDate !== null || original?.deadline) ? { deadline: deadlineDate } : {}) }))));
    if (!saved) return;
    allowLeave();
    showSavedMessage(contribution ? 'Savings recorded.' : 'Goal saved.');
    // A new goal opens on Savings with that goal selected: back to Savings when it is below this
    // screen, otherwise (from Overview or Budgets) Savings replaces this form.
    if (!contribution && !original) router.dismissTo({ pathname: '/savings', params: { goalId: newGoalId } });
    else if (canGoBack) router.back();
    else router.replace('/savings');
  }
  const missingGoal = contribution && !original;
  return <BulsaScreen header={<BackButton disabled={busy} />}
    footer={missingGoal ? null : <BulsaButton title={busy ? 'Saving…' : 'Save'} accessibilityLabel={contribution ? 'Save Savings Record' : 'Save Savings Goal'} disabled={blocked} onPress={() => void save()} />}>
    <View style={{ gap: 4 }}>
      {contribution && !!original && <Text style={ui.caption}>{original.title}</Text>}
      <Text accessibilityRole="header" style={ui.title}>{contribution ? 'Record savings' : original ? 'Edit goal' : 'New goal'}</Text>
    </View>
    {(loading || !!readError) && <ReadState loading={loading} error={readError} retry={retry} />}
    {missingGoal ? <Text style={ui.body}>Set a savings goal first.</Text> : <>
      {!contribution && <Field label="Goal name" value={title} onChangeText={value => { setTitle(value); clearMessages(); }} editable={!blocked} />}
      {fixedTarget === 'none' ? null : fixedTarget ? <View style={ui.card}>
        <Text style={ui.caption}>Target amount</Text>
        <Text style={ui.amountSmall}>{shortPesos(original!.targetCentavos)}</Text>
        <Text style={ui.caption}>{fixedTarget}</Text>
      </View> : <AmountCard label={contribution ? 'Amount saved' : 'Target amount'} value={amount} onChangeText={value => { setAmount(value); clearMessages(); }} editable={!blocked} />}
      {contribution ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 8 }}>
        {!todayOnly && <DateChip label="Date" value={date} disabled={blocked} onChange={value => { setDate(value); clearMessages(); }} />}
        {!showNote && <Chip kind="add" label="Add note" disabled={blocked} onPress={() => setShowNote(true)} />}
      </View> : original?.kind === 'ipon' ? null : showDeadline ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 8 }}>
        <DateChip label="Target date" prefix="Target" value={deadline} disabled={blocked} onChange={value => { setDeadline(value); clearMessages(); }} />
        <Chip kind="value" icon={Icons.close} label="No target date" disabled={blocked} onPress={() => { setDeadline(''); setShowDeadline(false); clearMessages(); }} />
      </View> : <View style={{ alignItems: 'flex-start' }}>
        <Chip kind="add" label="Target date (optional)" disabled={blocked} onPress={() => { setDeadline(displayDate(localDate())); setShowDeadline(true); }} />
      </View>}
      {todayOnly && <Text style={ui.caption}>Counts for today. You cannot save for another day.</Text>}
      {contribution && showNote && <Field label="Note" value={note} onChangeText={setNote} multiline editable={!blocked} autoFocus />}
      {!!validation && <Text accessibilityLiveRegion="polite" style={ui.error}>{validation}</Text>}{!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
    </>}
    {discardPopup}
  </BulsaScreen>;
}
