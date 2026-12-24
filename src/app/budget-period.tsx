import { useState, useCallback, useRef } from 'react';
import { BackHandler, Text, View } from 'react-native';
import { useCanGoBack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { BulsaScreen } from '../components/bulsa-screen';
import { BackButton, Field, ReadState, useUI } from '../components/bulsa-form';
import { BulsaButton } from '../components/bulsa-button';
import { CenteredPopup } from '../components/centered-popup';
import { useBudgetPeriods } from '../hooks/use-budget-periods';
import { useLedger, useSaveAction } from '../hooks/use-ledger';
import { deleteBudgetPeriod, saveBudgetPeriod } from '../storage/budget-periods';
import { periodSpending, PLAN_NAME_MAX_LENGTH, validatePlanName, type BudgetPeriod } from '../lib/budget-periods';
import { displayDate, parseDisplayDate } from '../lib/display-date';
import { formatCentavos, spendingPlanResult } from '../lib/money';
import { useCurrentDate } from '../hooks/use-current-date';
import { parseBalance } from '../lib/form-money';
import { centavosInput } from '../lib/editing';
import { HeaderDeleteButton } from '../components/header-delete-button';
import { AmountCard, DateChip, IconTile, Icons, InfoHint } from '../components/bulsa-ui';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { showSavedMessage } from '../components/saved-toast';

export default function BudgetPeriodScreen() {
  const { period } = useLocalSearchParams<{ period?: string }>();
  const ui = useUI();
  const state = useBudgetPeriods();
  if (!state.loaded) return <BulsaScreen header={<BackButton />}><ReadState loading={state.loading} error={state.error} retry={() => void state.reload()} /></BulsaScreen>;
  // Only Edit (with `period`) opens this screen; new plans start in the spending limit form.
  const original = period ? state.periods.find(row => row.id === period) : undefined;
  if (!original) return <BulsaScreen header={<BackButton />}><Text style={ui.body}>That spending plan is no longer available.</Text></BulsaScreen>;
  return <PeriodForm key={original.id} original={original} periods={state.periods} sourceLoading={state.loading} sourceError={state.error} retry={() => void state.reload()} />;
}

function PeriodForm({ original: source, periods, sourceLoading, sourceError, retry }: {
  original: BudgetPeriod; periods: BudgetPeriod[]; sourceLoading: boolean; sourceError: string; retry: () => void;
}) {
  const [original] = useState(source);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const ui = useUI();
  const { colors: C } = useBulsaTheme();
  const today = useCurrentDate();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const id = original.id;
  const [title, setTitle] = useState(original.title);
  const [amount, setAmount] = useState(centavosInput(original.limitCentavos));
  const [start, setStart] = useState(displayDate(original.startDate));
  const [end, setEnd] = useState(displayDate(original.endDate));
  const [review, setReview] = useState<BudgetPeriod | null>(null);
  const [validation, setValidation] = useState('');
  const [dateIssues, setDateIssues] = useState<{ start?: string; end?: string }>({});
  const [baseline] = useState(() => ({ title, amount, start, end }));
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const writing = useRef(false);
  const ledger = useLedger();
  const { busy, error, run, clearError } = useSaveAction();
  const dirty = title !== baseline.title || amount !== baseline.amount || start !== baseline.start || end !== baseline.end;
  const exit = () => { if (!writing.current && !busy) { if (canGoBack) router.back(); else router.replace('/budgets'); } };
  const leave = useCallback(() => {
    if (busy || writing.current) return;
    if (confirmDelete) { setConfirmDelete(false); return; }
    if (confirmDiscard) { setConfirmDiscard(false); return; }
    if (review) { setReview(null); return; }
    if (dirty) setConfirmDiscard(true);
    else if (canGoBack) router.back();
    else router.replace('/budgets');
  }, [busy, confirmDelete, confirmDiscard, review, dirty, canGoBack, router]);
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { leave(); return true; });
    return () => sub.remove();
  }, [leave]));
  async function commit(work: () => Promise<void>, onSuccess: () => void) {
    if (writing.current || busy) return;
    writing.current = true;
    try { if (await run(work)) onSuccess(); }
    finally { writing.current = false; }
  }
  const blocked = sourceLoading || !!sourceError || busy || ledger.loading || !!ledger.error || !ledger.data;
  let spent: number | null = null;
  let calculationError = '';
  try { if (review && ledger.data) spent = periodSpending(ledger.data, review); }
  catch (cause) { calculationError = cause instanceof Error ? cause.message : 'Could not calculate spending.'; }
  function prepare() {
    const issues: { start?: string; end?: string } = {};
    let startDate = '', endDate = '';
    try { startDate = parseDisplayDate(start); }
    catch (cause) { issues.start = cause instanceof Error ? cause.message : 'Check the start date.'; }
    try { endDate = parseDisplayDate(end); }
    catch (cause) { issues.end = cause instanceof Error ? cause.message : 'Check the end date.'; }
    if (startDate && endDate) {
      if (endDate < startDate) issues.end = `Choose ${displayDate(startDate)} or later.`;
      else {
        const overlap = periods.find(row => row.id !== id && row.startDate <= endDate && row.endDate >= startDate);
        if (overlap) issues.end = `These dates overlap ${overlap.title} (${displayDate(overlap.startDate)} – ${displayDate(overlap.endDate)}). Choose dates outside that plan.`;
      }
    }
    setDateIssues(issues);
    setValidation(''); clearError();
    if (issues.start || issues.end) return;
    try {
      const limitCentavos = parseBalance(amount);
      if (limitCentavos === null || limitCentavos < 0) throw new Error('Enter a limit of zero or more, with up to two decimal places.');
      const planTitle = title === original.title ? title : title.trim();
      validatePlanName(planTitle, original.title);
      setReview({ id, title: planTitle, startDate, endDate, limitCentavos });
      setValidation('');
    } catch (cause) { setValidation(cause instanceof Error ? cause.message : 'Check the plan details.'); }
  }
  async function save() {
    if (!review || blocked || calculationError) return;
    await commit(() => saveBudgetPeriod(review, original), () => {
      showSavedMessage('Plan saved.');
      if (canGoBack) router.back();
      else router.replace({ pathname: '/budgets', params: { period: id } });
    });
  }
  // An edit clears the messages about the earlier values.
  function clearMessages() { setDateIssues({}); setValidation(''); clearError(); }
  function changeStart(value: string) { setStart(value); clearMessages(); }
  function changeEnd(value: string) { setEnd(value); clearMessages(); }
  // Edit Spending Plan draft (2026-12 redesign): Back with a round Delete in the header, the name card,
  // a big limit amount, date chips, then Cancel and Review pinned at the bottom.
  const header = <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
    <BackButton disabled={busy} onPress={leave} />
    {!review && <HeaderDeleteButton accessibilityLabel="Delete Plan" accessibilityHint="Opens a confirmation" disabled={busy || sourceLoading || !!sourceError} onPress={() => { clearError(); setConfirmDelete(true); }} />}
  </View>;
  return <BulsaScreen header={header}
    footer={review
      ? <BulsaButton title={busy ? 'Saving…' : 'Save Spending Plan'} disabled={blocked || !!calculationError} onPress={() => void save()} />
      : <>
        {/* Cancel stays: it is the unsaved-changes exit (asks before discarding a changed draft). */}
        <BulsaButton secondary title="Cancel" disabled={busy} onPress={leave} />
        <BulsaButton title="Review Spending Plan" disabled={blocked} onPress={prepare} />
      </>}>
    <Text accessibilityRole="header" style={ui.title}>{review ? 'Review Spending Plan' : 'Edit Spending Plan'}</Text>
    {(sourceLoading || sourceError) && <ReadState loading={sourceLoading} error={sourceError} retry={retry} />}
    {ledger.loading || ledger.error ? <ReadState loading={ledger.loading} error={ledger.error} retry={() => void ledger.reload()} /> : null}
    {review ? <>
      <View style={[ui.card, { gap: 12 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <IconTile icon={Icons.calendar} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={ui.heading}>{review.title}</Text>
            <Text style={ui.caption}>{displayDate(review.startDate)} – {displayDate(review.endDate)}</Text>
          </View>
        </View>
        <View style={{ height: 1, backgroundColor: C.track }} />
        <Text style={ui.body}>Spending Limit · {formatCentavos(review.limitCentavos)}</Text>
        {spent !== null && !blocked && !calculationError && <><Text style={ui.body}>{formatCentavos(spent)} already spent during these dates</Text><Text style={ui.heading}>{spendingPlanResult(review.limitCentavos - spent, today > review.endDate)}</Text></>}
        {!!calculationError && <Text style={ui.error}>{calculationError}</Text>}
      </View>
      <InfoHint text="Only expenses on these dates count" />
      <BulsaButton secondary title="Change Details" disabled={busy} onPress={() => setReview(null)} />
    </> : <>
      <View style={{ backgroundColor: C.surface, borderRadius: 20, borderWidth: 1, borderColor: C.track, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 16, gap: 4 }}>
        <Field grouped label="Plan Name" value={title} onChangeText={value => { setTitle(value); clearMessages(); }} editable={!busy} maxLength={Math.max(PLAN_NAME_MAX_LENGTH, original.title.length)}
          style={{ borderWidth: 0, borderBottomWidth: 1, borderRadius: 0, paddingHorizontal: 0, minHeight: 48, fontSize: 18, fontWeight: '600' }} />
        {title.length > PLAN_NAME_MAX_LENGTH && <Text style={ui.caption}>Shorten to {PLAN_NAME_MAX_LENGTH} characters to rename.</Text>}
      </View>
      <AmountCard label="Spending Limit (PHP)" value={amount} onChangeText={value => { setAmount(value); clearMessages(); }} editable={!busy} placeholder="0.00" />
      {/* Start and End sit side by side, and stack on a narrow phone or large text. */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <View style={{ flexGrow: 1, flexBasis: 140, minWidth: 0, gap: 6 }}>
          <Text style={ui.caption}>Start Date</Text>
          <DateChip label="Start Date" value={start} issue={dateIssues.start} onChange={changeStart} disabled={busy} />
        </View>
        <View style={{ flexGrow: 1, flexBasis: 140, minWidth: 0, gap: 6 }}>
          <Text style={ui.caption}>End Date</Text>
          <DateChip label="End Date" value={end} issue={dateIssues.end} onChange={changeEnd} disabled={busy} />
        </View>
      </View>
      {!!(dateIssues.start || dateIssues.end) && <Text accessibilityLiveRegion="polite" style={ui.error}>Check the dates above.</Text>}
    </>}
    {!!validation && <Text accessibilityLiveRegion="polite" style={ui.error}>{validation}</Text>}
    {!!error && !confirmDelete && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
    {confirmDelete && <CenteredPopup plain onClose={() => setConfirmDelete(false)} busy={busy} footer={<>
      <BulsaButton destructive title={busy ? 'Deleting…' : 'Delete Plan'} disabled={busy} onPress={async () => {
        // Back to where Edit was tapped; Budgets shows today's plan once this one is gone.
        await commit(() => deleteBudgetPeriod(original), () => {
          showSavedMessage('Plan deleted.');
          if (canGoBack) router.back();
          else router.replace('/budgets');
        });
      }} />
      <BulsaButton secondary title="Keep Plan" disabled={busy} onPress={() => setConfirmDelete(false)} />
    </>}>
      <View style={{ alignItems: 'center', gap: 8 }}>
        <IconTile icon={Icons.trash} size={48} tone="warning" />
        <Text accessibilityRole="header" style={[ui.heading, { textAlign: 'center' }]}>Delete this plan?</Text>
        <Text style={[ui.body, { textAlign: 'center', fontWeight: '600' }]}>{original.title}</Text>
        <Text style={[ui.caption, { textAlign: 'center' }]}>{displayDate(original.startDate)} – {displayDate(original.endDate)}</Text>
      </View>
      <InfoHint text="Expenses and wallets stay the same" />
      {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
    </CenteredPopup>}
    {confirmDiscard && <CenteredPopup plain onClose={() => setConfirmDiscard(false)} footer={<>
      <BulsaButton destructive title="Discard Changes" onPress={exit} />
      <BulsaButton secondary title="Keep Editing" onPress={() => setConfirmDiscard(false)} />
    </>}>
      <Text accessibilityRole="header" style={ui.heading}>Discard Changes?</Text>
      <Text style={ui.body}>Your plan changes haven’t been saved.</Text>
    </CenteredPopup>}
  </BulsaScreen>;
}
