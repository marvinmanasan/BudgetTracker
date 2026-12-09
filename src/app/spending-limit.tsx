import { useCallback, useState } from 'react';
import { Alert, BackHandler, Pressable, Switch, Text, View } from 'react-native';
import { useCanGoBack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { BulsaScreen } from '../components/bulsa-screen';
import { BackButton, Field, ReadState, useUI } from '../components/bulsa-form';
import { BulsaButton } from '../components/bulsa-button';
import { BudgetCalendar } from '../components/budget-calendar';
import { CategoryPicker } from '../components/category-picker';
import { HeaderDeleteButton } from '../components/header-delete-button';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useSpendingLimits } from '../hooks/use-spending-limits';
import { useSaveAction } from '../hooks/use-ledger';
import { useCurrentDate } from '../hooks/use-current-date';
import { centavosInput } from '../lib/editing';
import { displayDate, parseDisplayDate } from '../lib/display-date';
import { newRecordId, parseBalance } from '../lib/form-money';
import { formatCentavos } from '../lib/money';
import { limitAllocations, limitCadences, limitWindow, validateLimitAllocations, type LimitCadence, type SpendingLimit } from '../lib/spending-limits';
import { deleteSpendingLimit, saveSpendingLimit } from '../storage/spending-limits';

export default function SpendingLimitScreen() {
  // cadence=Custom comes from "New Plan for Custom Dates"; amount comes from the Monthly Limit screen.
  const { id, amount: startingAmount, cadence: startingCadence } = useLocalSearchParams<{ id?: string; amount?: string; cadence?: string }>();
  const state = useSpendingLimits();
  const initial = state.rules.find(rule => rule.id === id);
  if (state.error || state.loading && !initial || id && !initial) {
    return <BulsaScreen header={<BackButton />}><ReadState loading={state.loading}
      error={state.error || (!state.loading ? 'This limit is no longer available.' : '')} retry={state.reload} /></BulsaScreen>;
  }
  return <LimitForm key={id ?? 'new'} initial={initial} startingAmount={startingAmount} startCustom={startingCadence === 'Custom'} />;
}

// The form is split into steps so each screen asks one thing.
// New limits walk Amount → Timeline → Category Limits → Review.
// Existing limits open on Review; "Edit" on a section opens that step and "Done" returns.
const STEPS = ['Amount', 'Timeline', 'Category Limits', 'Review'] as const;
const REVIEW = 3;

function LimitForm({ initial, startingAmount, startCustom = false }: { initial?: SpendingLimit; startingAmount?: string; startCustom?: boolean }) {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const ui = useUI();
  const today = useCurrentDate();
  const { colors, preferences, saving, save } = useBulsaTheme();
  const { busy, error, run, clearError } = useSaveAction();
  const [id] = useState(() => newRecordId('limit'));
  const [cadence, setCadence] = useState<LimitCadence>(initial?.cadence ?? (startCustom ? 'Custom' : 'Monthly'));
  const [amount, setAmount] = useState(initial ? centavosInput(initial.limitCentavos) : startingAmount ?? '');
  const [start, setStart] = useState(displayDate(initial?.startDate ?? today));
  const [end, setEnd] = useState(displayDate(initial?.endDate ?? today));
  const [allocations, setAllocations] = useState(() => initial ? limitAllocations(initial) : []);
  const [category, setCategory] = useState('');
  const [categoryAmount, setCategoryAmount] = useState('');
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [issue, setIssue] = useState('');
  const [settingError, setSettingError] = useState('');
  const [step, setStep] = useState(initial ? REVIEW : 0);
  const [returnToReview, setReturnToReview] = useState(false);
  const pastRecurring = !!initial && initial.cadence !== 'Custom' && !!initial.endDate && initial.endDate < today;
  const timelines = initial && (initial.cadence === 'Custom' || pastRecurring) ? [[initial.cadence]]
    : [limitCadences.slice(0, 2), limitCadences.slice(2)];
  const window = cadence === 'Custom' ? null : limitWindow(cadence, today);
  const starts = initial?.cadence === cadence && window
    ? (initial.startDate > window.startDate ? initial.startDate : window.startDate)
    : today;
  const timelineText = pastRecurring ? `${displayDate(initial.startDate)} – ${displayDate(initial.endDate!)}`
    : window ? `Repeats ${cadence.toLowerCase()} · ${displayDate(starts)} – ${displayDate(window.endDate)}`
    : `Custom Dates · ${start} – ${end}`;

  const AMOUNT_ISSUE = 'Enter a spending limit of zero or more.';
  // Any edit clears both the step message and a failed-save message, so a corrected value never shows a stale error.
  function clearMessages() { setIssue(''); clearError(); }
  function showIssue(cause: unknown, fallback: string) { setIssue(cause instanceof Error ? cause.message : fallback); }

  function categoryDraft() {
    if (!category && !categoryAmount) return allocations;
    const value = parseBalance(categoryAmount);
    if (!category || category === 'Everything Else' || value === null || value < 0) {
      throw new Error('Choose a category and enter its limit.');
    }
    return [...allocations.filter(row => row.category !== category), { category, limitCentavos: value }];
  }

  function applyCategory() {
    try {
      const limitCentavos = parseBalance(amount);
      if (limitCentavos === null || limitCentavos < 0) throw new Error(AMOUNT_ISSUE);
      setAllocations(validateLimitAllocations(limitCentavos, categoryDraft()));
      setCategory(''); setCategoryAmount(''); clearMessages(); return true;
    }
    catch (cause) { showIssue(cause, 'Check this category limit.'); return false; }
  }

  // Checks only the current step, so mistakes show where they were made. Save still validates everything.
  function next() {
    if (step === 0) {
      const value = parseBalance(amount);
      if (value === null || value < 0) { setIssue(AMOUNT_ISSUE); return; }
      if (returnToReview) {
        try { validateLimitAllocations(value, allocations); }
        catch (cause) { showIssue(cause, 'Check the category limits.'); setReturnToReview(false); setStep(2); return; }
      }
    }
    if (step === 1 && cadence === 'Custom' && !pastRecurring) {
      try { parseDisplayDate(start); parseDisplayDate(end); }
      catch (cause) { showIssue(cause, 'Check these dates.'); return; }
    }
    if (step === 2 && !applyCategory()) return;
    setIssue('');
    setReturnToReview(false);
    setStep(returnToReview ? REVIEW : step + 1);
  }

  function edit(target: number) { setIssue(''); setReturnToReview(true); setStep(target); }

  // Returns true when Back moved within the form instead of leaving it.
  // The category picker only reports "not busy" while mounted, so stay on its step until it finishes.
  const stepBack = useCallback(() => {
    if (busy || (step === 2 && categoryBusy)) return true;
    setIssue('');
    if (returnToReview) { setReturnToReview(false); setStep(REVIEW); return true; }
    if (step > 0 && !(initial && step === REVIEW)) { setStep(step - 1); return true; }
    return false;
  }, [busy, categoryBusy, returnToReview, step, initial]);

  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', stepBack);
    return () => sub.remove();
  }, [stepBack]));

  async function saveLimit() {
    const limitCentavos = parseBalance(amount);
    if (limitCentavos === null || limitCentavos < 0) { setIssue(AMOUNT_ISSUE); setStep(0); setReturnToReview(false); return; }
    // Validate once here; the same rows are saved below.
    let rows: ReturnType<typeof validateLimitAllocations>;
    try { rows = validateLimitAllocations(limitCentavos, categoryDraft()); }
    catch (cause) { showIssue(cause, 'Check the category limits.'); setStep(2); setReturnToReview(false); return; }
    const success = await run(async () => {
      const custom = cadence === 'Custom';
      const editExisting = initial && (pastRecurring || (custom && initial.cadence === 'Custom'));
      const draft = {
        id: editExisting ? initial.id : id, cadence, limitCentavos,
        startDate: custom ? parseDisplayDate(start) : pastRecurring ? initial.startDate : today,
        endDate: custom ? parseDisplayDate(end) : pastRecurring ? initial.endDate : null,
        allocations: JSON.stringify(rows),
      };
      await saveSpendingLimit(draft, initial);
    });
    if (success) router.dismissTo('/budgets');
  }

  function confirmDelete() {
    if (!initial) return;
    Alert.alert('Delete spending limit?', 'This also removes category limits from this plan. Your expenses stay in Activity.', [
      { text: 'Keep limit', style: 'cancel' },
      { text: 'Delete limit', style: 'destructive', onPress: async () => {
        if (await run(() => deleteSpendingLimit(initial, today))) router.back();
      } },
    ]);
  }

  const parsedAmount = parseBalance(amount);
  const nextTitle = returnToReview ? 'Done' : step === 2 ? (allocations.length || category || categoryAmount ? 'Review' : 'Skip for Now') : 'Next';

  return <BulsaScreen header={<View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
    <BackButton disabled={busy || (step === 2 && categoryBusy)} onPress={() => { if (!stepBack()) { if (canGoBack) router.back(); else router.replace('/budgets'); } }} />
    {initial && <HeaderDeleteButton accessibilityLabel="Delete spending limit" disabled={busy} onPress={confirmDelete} />}
  </View>}>
    <View style={{ gap: 4 }}>
      <Text style={ui.caption}>{step === REVIEW ? (initial ? 'Spending Limit' : 'Last Step') : `Step ${step + 1} of ${STEPS.length}`}</Text>
      <Text style={ui.title}>{step === REVIEW ? (initial ? 'Edit Spending Limit' : 'Review Your Limit') : STEPS[step]}</Text>
    </View>
    {step < REVIEW && <StepDots step={step} />}

    {step === 0 && <>
      <Text style={ui.body}>How much do you want to spend at most?</Text>
      <Field label="Spending Limit (PHP)" value={amount} onChangeText={value => { setAmount(value); clearMessages(); }} keyboardType="decimal-pad" placeholder="0.00" editable={!busy} autoFocus={!initial} />
      <Text style={ui.caption}>Zero is allowed. A limit never moves wallet money.</Text>
    </>}

    {step === 1 && <>
      <Text style={ui.body}>Should this limit start over every day, week or month, or cover dates you choose?</Text>
      <View style={{ gap: 8 }}>
        {timelines.map(row => <View key={row[0]} style={{ flexDirection: 'row', gap: 8 }}>
          {row.map(item => <View key={item} style={{ flex: 1 }}>
            <BulsaButton secondary selected={cadence === item} disabled={busy} title={item === 'Custom' ? 'Custom Dates' : item} onPress={() => setCadence(item)} />
          </View>)}
        </View>)}
      </View>
      {pastRecurring || window ? <Text style={ui.caption}>{timelineText}</Text> : <View style={ui.card}>
        <Field grouped label="Start Date (MM-DD-YYYY)" value={start} onChangeText={setStart} editable={!busy} maxLength={10}
          action={<BudgetCalendar label="Choose Start Date" value={start} onChange={setStart} disabled={busy} />} />
        <Field grouped label="End Date (MM-DD-YYYY)" value={end} onChangeText={setEnd} editable={!busy} maxLength={10}
          action={<BudgetCalendar label="Choose End Date" value={end} onChange={setEnd} disabled={busy} />} />
      </View>}
      {initial && initial.cadence !== 'Custom' && cadence === 'Custom' &&
        <Text style={ui.caption}>Your recurring limit resumes after these dates.</Text>}
    </>}

    {step === 2 && <>
      <Text style={ui.body}>Optional: cap spending for a few categories inside this limit.</Text>
      {allocations.map(row => <View key={row.category} style={[ui.card, { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }]}>
        <Text style={[ui.body, { flex: 1, minWidth: 140 }]}>{row.category} · {formatCentavos(row.limitCentavos)}</Text>
        <BulsaButton secondary title="Edit" accessibilityLabel={'Edit limit for ' + row.category} disabled={busy}
          onPress={() => { setCategory(row.category); setCategoryAmount(centavosInput(row.limitCentavos)); clearMessages(); }} />
        <BulsaButton secondary title="Remove" accessibilityLabel={'Remove limit for ' + row.category} disabled={busy}
          onPress={() => { setAllocations(allocations.filter(item => item !== row)); if (category === row.category) { setCategory(''); setCategoryAmount(''); } clearMessages(); }} />
      </View>)}
      <CategoryPicker kind="expense" value={category} onChange={value => { setCategory(value); clearMessages(); }} disabled={busy} onBusyChange={setCategoryBusy} />
      <Field label="Category Limit (PHP)" value={categoryAmount} onChangeText={value => { setCategoryAmount(value); clearMessages(); }} keyboardType="decimal-pad" placeholder="0.00" editable={!busy} />
      <BulsaButton secondary disabled={busy || categoryBusy || !category} title="Add Category Limit" onPress={applyCategory} />
    </>}

    {step === REVIEW && <>
      <View style={ui.card}>
        <ReviewRow label="Amount" value={parsedAmount === null ? amount || 'Not set' : formatCentavos(parsedAmount)} disabled={busy} onEdit={() => edit(0)} />
        <ReviewRow label="Timeline" value={timelineText} disabled={busy} onEdit={() => edit(1)} />
        <ReviewRow label="Category Limits" value={allocations.length ? allocations.map(row => `${row.category} · ${formatCentavos(row.limitCentavos)}`).join('\n') : 'None'} disabled={busy} onEdit={() => edit(2)} />
      </View>
      <View style={[ui.card, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }]}>
        <Text style={[ui.body, { flex: 1 }]}>Show on expense form</Text>
        <Switch accessibilityLabel="Show on expense form" value={preferences.showMonthlyLimitOnExpense} disabled={saving || busy}
          trackColor={{ false: colors.track, true: colors.accent }} onValueChange={async value => {
            setSettingError(await save({ showMonthlyLimitOnExpense: value }) ? '' : 'Could not save this choice.');
          }} />
      </View>
      {!!settingError && <Text style={ui.error}>{settingError}</Text>}
    </>}

    {!!issue && <Text accessibilityLiveRegion="polite" style={ui.error}>{issue}</Text>}
    {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
    {step === REVIEW
      ? <BulsaButton title={busy ? 'Saving…' : 'Save Limit'} disabled={busy} onPress={() => void saveLimit()} />
      : <BulsaButton title={nextTitle} disabled={busy || (step === 2 && categoryBusy)} onPress={next} />}
  </BulsaScreen>;
}

function StepDots({ step }: { step: number }) {
  const { colors } = useBulsaTheme();
  return <View accessible accessibilityLabel={`Step ${step + 1} of ${STEPS.length}`} style={{ flexDirection: 'row', gap: 6 }}>
    {STEPS.map((name, index) => <View key={name} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: index <= step ? colors.accent : colors.track }} />)}
  </View>;
}

function ReviewRow({ label, value, disabled, onEdit }: { label: string; value: string; disabled: boolean; onEdit: () => void }) {
  const ui = useUI();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 }}>
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={ui.caption}>{label}</Text>
      <Text style={ui.body}>{value}</Text>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${label}`} disabled={disabled} onPress={onEdit}
      style={({ pressed }) => [{ minHeight: 48, minWidth: 48, paddingHorizontal: 8, justifyContent: 'center' }, (pressed || disabled) && { opacity: 0.65 }]}>
      <Text style={ui.backLabel}>Edit</Text>
    </Pressable>
  </View>;
}
