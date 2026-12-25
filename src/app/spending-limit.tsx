import { withInteractionSound } from '../services/feedback';
import { useCallback, useState } from 'react';
import { BackHandler, Pressable, Switch, Text, View, useWindowDimensions } from 'react-native';
import { useCanGoBack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { BulsaScreen } from '../components/bulsa-screen';
import { BackButton, ReadState, useUI } from '../components/bulsa-form';
import { BulsaButton } from '../components/bulsa-button';
import { BulsaSymbol } from '../components/bulsa-symbol';
import { AmountCard, Chip, DateChip, IconTile, Icons, InfoHint, SegmentedControl, type Segment } from '../components/bulsa-ui';
import { CategoryPicker } from '../components/category-picker';
import { CenteredPopup } from '../components/centered-popup';
import { ConfirmPopup } from '../components/confirm-popup';
import { showSavedMessage } from '../components/saved-toast';
import { HeaderDeleteButton } from '../components/header-delete-button';
import { useBulsaLook, useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useCategoryIcons } from '../hooks/use-category-icons';
import { useSpendingLimits } from '../hooks/use-spending-limits';
import { useSaveAction } from '../hooks/use-ledger';
import { useCurrentDate } from '../hooks/use-current-date';
import { useDiscardGuard } from '../hooks/use-discard-guard';
import { centavosInput } from '../lib/editing';
import { displayDate, parseDisplayDate } from '../lib/display-date';
import { newRecordId, parseBalance } from '../lib/form-money';
import { formatCentavos } from '../lib/money';
import { limitAllocations, limitWindow, recurringLimit, validateLimitAllocations, type LimitAllocation, type LimitCadence, type SpendingLimit } from '../lib/spending-limits';
import { deleteSpendingLimit, limitReplacedBy, saveSpendingLimit } from '../storage/spending-limits';

export default function SpendingLimitScreen() {
  // cadence=Custom comes from "Custom dates"; amount comes from the Monthly Limit screen;
  // edit=categories opens an existing limit straight on its category limits (Budgets › Category limits).
  const { id, amount: startingAmount, cadence: startingCadence, edit } = useLocalSearchParams<{ id?: string; amount?: string; cadence?: string; edit?: string }>();
  const state = useSpendingLimits();
  const initial = state.rules.find(rule => rule.id === id);
  if (state.error || state.loading && !initial || id && !initial) {
    return <BulsaScreen header={<BackButton />}><ReadState loading={state.loading}
      error={state.error || (!state.loading ? 'This limit is no longer available.' : '')} retry={state.reload} /></BulsaScreen>;
  }
  return <LimitForm key={id ?? 'new'} initial={initial} rules={state.rules} startingAmount={startingAmount} startCustom={startingCadence === 'Custom'} editCategories={!!initial && edit === 'categories'} />;
}

const CADENCES: Segment<LimitCadence>[] = [
  { value: 'Daily', label: 'Daily', icon: { ios: 'sun.max', android: 'light_mode', web: 'light_mode' } },
  { value: 'Weekly', label: 'Weekly', icon: { ios: 'calendar.day.timeline.left', android: 'view_week', web: 'view_week' } },
  { value: 'Monthly', label: 'Monthly', icon: Icons.calendar },
  { value: 'Custom', label: 'Custom', icon: { ios: 'arrow.left.and.right', android: 'date_range', web: 'date_range' } },
];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Dec 10" (this year) or "Jan 3, 2027". */
function monthDay(iso: string, today: string) {
  const label = `${MONTHS[Number(iso.slice(5, 7)) - 1] ?? iso.slice(5, 7)} ${Number(iso.slice(8, 10))}`;
  return iso.slice(0, 4) === today.slice(0, 4) ? label : `${label}, ${iso.slice(0, 4)}`;
}

type Draft = { amount: string; cadence: LimitCadence; start: string; end: string; allocations: LimitAllocation[] };
/** True when the amount, cadence, dates and category rows all match (rows compared in order). */
function sameDraft(a: Draft, b: Draft) {
  return a.amount === b.amount && a.cadence === b.cadence && a.start === b.start && a.end === b.end
    && a.allocations.length === b.allocations.length
    && a.allocations.every((row, i) => row.category === b.allocations[i].category && row.limitCentavos === b.allocations[i].limitCentavos);
}

/** Rows under their categories' current names. Storage already renamed the saved limit, so a draft must follow. */
function followRenames(rows: LimitAllocation[], renames?: ReadonlyMap<string, string>) {
  if (!rows.some(row => renames?.has(row.category))) return rows;
  const totals = new Map<string, number>();
  for (const row of rows) {
    const category = renames!.get(row.category) ?? row.category;
    totals.set(category, (totals.get(category) ?? 0) + row.limitCentavos);
  }
  return [...totals].map(([category, limitCentavos]) => ({ category, limitCentavos }));
}

// Two screens (2026-12 redesign, Budgets-NewLimit / CustomDates / Review drafts):
// edit = amount, how it repeats (or custom dates) and optional category limits; then Review.
// Existing limits open on Review; each Edit link opens the edit screen and Review returns.
// Back from an edit that started on Review: unchanged returns to Review silently; changed asks
// "Discard Changes?" first (Keep Editing stays; Discard Changes restores Review as it was).
function LimitForm({ initial, rules, startingAmount, startCustom = false, editCategories = false }: { initial?: SpendingLimit; rules: SpendingLimit[]; startingAmount?: string; startCustom?: boolean; editCategories?: boolean }) {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const ui = useUI();
  const today = useCurrentDate();
  const { fontScale } = useWindowDimensions();
  const { colors, preferences, saving, save } = useBulsaTheme();
  const { symbolFor, renames: allRenames } = useCategoryIcons();
  const { busy, error, run, clearError } = useSaveAction();
  const [id] = useState(() => newRecordId('limit'));
  const [cadence, setCadence] = useState<LimitCadence>(initial?.cadence ?? (startCustom ? 'Custom' : 'Monthly'));
  const [amount, setAmount] = useState(initial ? centavosInput(initial.limitCentavos) : startingAmount ?? '');
  const [start, setStart] = useState(displayDate(initial?.startDate ?? today));
  // User decision (2026-12): a new custom range ends at the end of this month by default.
  const [end, setEnd] = useState(displayDate(initial?.endDate ?? limitWindow('Monthly', today).endDate));
  const [typedAllocations, setAllocations] = useState(() => initial ? limitAllocations(initial) : []);
  // The category picker can rename a category while this form is open. Finished limits keep the old name.
  const renames = initial?.endDate && initial.endDate < today ? undefined : allRenames;
  const allocations = followRenames(typedAllocations, renames);
  const [category, setCategory] = useState('');
  const [categoryAmount, setCategoryAmount] = useState('');
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [showCategories, setShowCategories] = useState(editCategories);
  const [adding, setAdding] = useState(false);
  const [issue, setIssue] = useState('');
  const [step, setStep] = useState<'edit' | 'review'>(initial && !editCategories ? 'review' : 'edit');
  const [returnToReview, setReturnToReview] = useState(editCategories);
  const [snapshot, setSnapshot] = useState<Draft | null>(() => editCategories && initial ? {
    amount: centavosInput(initial.limitCentavos), cadence: initial.cadence, start: displayDate(initial.startDate),
    end: displayDate(initial.endDate ?? limitWindow('Monthly', today).endDate), allocations: limitAllocations(initial),
  } : null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // The saved limit this one would delete. Asked about before anything is written.
  const [replacing, setReplacing] = useState<SpendingLimit | null>(null);
  // "Show on expense form" is part of the form: it is saved with the limit, on Save.
  const [showOnExpense, setShowOnExpense] = useState(preferences.showMonthlyLimitOnExpense);
  // The form as it opened. Leaving the screen with anything changed asks "Discard changes?" first.
  const [baseline] = useState<Draft>(() => ({ amount, cadence, start, end, allocations }));
  const dirty = !sameDraft({ ...baseline, allocations: followRenames(baseline.allocations, renames) }, { amount, cadence, start, end, allocations }) || !!category || !!categoryAmount
    || showOnExpense !== preferences.showMonthlyLimitOnExpense;
  const { discardPopup, allowLeave } = useDiscardGuard(dirty, { busy });
  const pastRecurring = !!initial && initial.cadence !== 'Custom' && !!initial.endDate && initial.endDate < today;
  const cadences = initial && (initial.cadence === 'Custom' || pastRecurring) ? CADENCES.filter(item => item.value === initial.cadence) : CADENCES;
  const window = cadence === 'Custom' ? null : limitWindow(cadence, today);
  // Same rule as storage: a limit that replaces one with the same timeline counts from that window's start.
  const replaced = initial && initial.cadence !== 'Custom' ? initial : recurringLimit(rules, today);
  const starts = replaced?.cadence === cadence && window
    ? (replaced.startDate > window.startDate ? replaced.startDate : window.startDate)
    : today;
  const startsText = starts === today ? `Starts today · ${monthDay(today, today)}` : `Starts ${monthDay(starts, today)}`;
  let customText = `${start} – ${end}`;
  try { customText = `${monthDay(parseDisplayDate(start), today)} – ${monthDay(parseDisplayDate(end), today)}`; } catch { /* the typed dates show as typed */ }
  const timelineText = pastRecurring ? `${displayDate(initial.startDate)} – ${displayDate(initial.endDate!)}`
    : window ? `${cadence} · ${starts === today ? 'starts' : 'started'} ${monthDay(starts, today)}`
    : `Custom · ${customText}`;

  const AMOUNT_ISSUE = 'Enter a spending limit of zero or more.';
  // Any edit clears both the form message and a failed-save message, so a corrected value never shows a stale error.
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
      setCategory(''); setCategoryAmount(''); setAdding(false); clearMessages(); return true;
    }
    catch (cause) { showIssue(cause, 'Check this category limit.'); return false; }
  }

  // Review checks the whole edit screen; mistakes stay on it. Save still validates everything.
  function review() {
    const value = parseBalance(amount);
    if (value === null || value < 0) { setIssue(AMOUNT_ISSUE); return; }
    if (cadence === 'Custom' && !pastRecurring) {
      try { if (parseDisplayDate(end) < parseDisplayDate(start)) throw new Error('Choose an end date on or after the start date.'); }
      catch (cause) { showIssue(cause, 'Check these dates.'); return; }
    }
    let rows: LimitAllocation[];
    try { rows = validateLimitAllocations(value, categoryDraft()); }
    catch (cause) { showIssue(cause, 'Check the category limits.'); setShowCategories(true); return; }
    setAllocations(rows); setCategory(''); setCategoryAmount(''); setAdding(false);
    setIssue(''); setSnapshot(null); setReturnToReview(false); setStep('review');
  }

  function edit(section?: 'categories') {
    setSnapshot({ amount, cadence, start, end, allocations });
    clearMessages(); setReturnToReview(true); setStep('edit');
    if (section === 'categories') { setShowCategories(true); setAdding(allocations.length === 0); }
  }

  // Drops an edit started on Review: restores the snapshot and shows Review as it was.
  // The category picker only reports "not busy" while mounted, so stay on the edit screen until it finishes.
  const discardEdits = useCallback(() => {
    if (busy || categoryBusy) return;
    setIssue(''); setConfirmDiscard(false);
    if (snapshot) { setAmount(snapshot.amount); setCadence(snapshot.cadence); setStart(snapshot.start); setEnd(snapshot.end); setAllocations(snapshot.allocations); }
    setCategory(''); setCategoryAmount(''); setAdding(false); setSnapshot(null);
    setReturnToReview(false); setStep('review');
  }, [busy, categoryBusy, snapshot]);

  // Returns true when Back moved within the form instead of leaving it. An open popup closes first.
  // A changed edit started on Review asks before discarding; an unchanged one returns silently.
  const stepBack = useCallback(() => {
    if (busy || (step === 'edit' && categoryBusy)) return true;
    if (confirmDelete) { setConfirmDelete(false); return true; }
    if (replacing) { setReplacing(null); return true; }
    if (confirmDiscard) { setConfirmDiscard(false); return true; }
    if (step === 'edit' && returnToReview) {
      if (snapshot && !sameDraft({ ...snapshot, allocations: followRenames(snapshot.allocations, renames) }, { amount, cadence, start, end, allocations })) setConfirmDiscard(true);
      else discardEdits();
      return true;
    }
    setIssue('');
    if (step === 'review' && !initial) { setStep('edit'); return true; }
    return false;
  }, [busy, categoryBusy, confirmDelete, replacing, confirmDiscard, returnToReview, step, initial, snapshot, renames, amount, cadence, start, end, allocations, discardEdits]);

  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', stepBack);
    return () => sub.remove();
  }, [stepBack]));

  async function saveLimit(approved?: SpendingLimit) {
    const limitCentavos = parseBalance(amount);
    if (limitCentavos === null || limitCentavos < 0) { setIssue(AMOUNT_ISSUE); setStep('edit'); setReturnToReview(false); return; }
    // Validate once here; the same rows are saved below.
    let rows: ReturnType<typeof validateLimitAllocations>;
    try { rows = validateLimitAllocations(limitCentavos, allocations); }
    catch (cause) { showIssue(cause, 'Check the category limits.'); setShowCategories(true); setStep('edit'); setReturnToReview(false); return; }
    let found: SpendingLimit | undefined;
    const success = await run(async () => {
      const custom = cadence === 'Custom';
      const editExisting = initial && (pastRecurring || (custom && initial.cadence === 'Custom'));
      const draft = {
        id: editExisting ? initial.id : id, cadence, limitCentavos,
        startDate: custom ? parseDisplayDate(start) : pastRecurring ? initial.startDate : today,
        endDate: custom ? parseDisplayDate(end) : pastRecurring ? initial.endDate : null,
        allocations: JSON.stringify(rows),
      };
      found = await limitReplacedBy(draft, initial);
      if (found && found.id !== approved?.id) return;
      // The switch saves first: if it fails, nothing is saved and Save can simply be tried again.
      if (showOnExpense !== preferences.showMonthlyLimitOnExpense && !await save({ showMonthlyLimitOnExpense: showOnExpense })) {
        throw new Error('Could not save "Show on expense form". Nothing was saved. Please try again.');
      }
      await saveSpendingLimit(draft, initial, 'bulsa.db', found?.id ?? null);
    });
    if (success && found && found.id !== approved?.id) { setReplacing(found); return; }
    if (success) leaveToBudgets('Spending limit saved.');
  }

  // Save and Delete leave the same way: back to Budgets (also past the Monthly Limit screen
  // when this form was opened from its "Use a Different Timeline").
  function leaveToBudgets(message: string) {
    allowLeave();
    showSavedMessage(message);
    router.dismissTo('/budgets');
  }

  async function deleteLimit() {
    if (!initial) return;
    if (await run(() => deleteSpendingLimit(initial, today))) { setConfirmDelete(false); leaveToBudgets('Spending limit deleted.'); }
  }

  const parsedAmount = parseBalance(amount);
  const messages = <>
    {!!issue && <Text accessibilityLiveRegion="polite" style={ui.error}>{issue}</Text>}
    {!!error && !confirmDelete && !replacing && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
  </>;
  // One confirmation style (ConfirmPopup); a failed delete keeps it open with the reason.
  const popups = <>
    {confirmDelete && <ConfirmPopup title="Delete spending limit?" message="This also removes category limits from this plan. Your expenses stay in Activity."
      confirmLabel={busy ? 'Deleting…' : 'Delete Limit'} keepLabel="Keep Limit" busy={busy} error={error}
      onConfirm={() => void deleteLimit()} onKeep={() => setConfirmDelete(false)} />}
    {replacing && <ConfirmPopup icon={Icons.repeat} title="Replace your current limit?"
      message={`${replacing.cadence} · ${formatCentavos(replacing.limitCentavos)}, started ${monthDay(replacing.startDate, today)}. The new limit starts the same day, so the old one and its category limits are removed. Your expenses stay in Activity.`}
      confirmLabel={busy ? 'Saving…' : 'Replace Limit'} keepLabel="Keep Current Limit" busy={busy} error={error}
      onConfirm={() => void saveLimit(replacing)} onKeep={() => { clearError(); setReplacing(null); }} />}
    {discardPopup}
  </>;
  const header = <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
    <BackButton disabled={busy || (step === 'edit' && categoryBusy)} onPress={() => { if (!stepBack()) { if (canGoBack) router.back(); else router.replace('/budgets'); } }} />
    {initial && <HeaderDeleteButton accessibilityLabel="Delete spending limit" accessibilityHint="Opens a confirmation" disabled={busy} onPress={() => { clearError(); setConfirmDelete(true); }} />}
  </View>;

  if (step === 'review') return <BulsaScreen header={header}
    footer={<BulsaButton title={busy ? 'Saving…' : 'Save Limit'} disabled={busy} onPress={() => void saveLimit()} />}>
    <Text accessibilityRole="header" style={ui.title}>Review limit</Text>
    <View style={[ui.card, { paddingHorizontal: 16, paddingVertical: 0, gap: 0 }]}>
      <ReviewRow label="Amount" strong value={parsedAmount === null ? amount || 'Not set' : formatCentavos(parsedAmount)} disabled={busy} onEdit={() => edit()} />
      <ReviewRow label="Repeats" value={timelineText} disabled={busy} onEdit={() => edit()} />
      <ReviewRow last label="Categories" value={allocations.length ? allocations.map(row => `${row.category} · ${formatCentavos(row.limitCentavos)}`).join('\n') : 'None'} disabled={busy} onEdit={() => edit('categories')} />
    </View>
    <View style={[ui.card, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, paddingVertical: 8 }]}>
      <Text style={[ui.body, { flex: 1, fontWeight: '500' }]}>Show on expense form</Text>
      <Switch accessibilityLabel="Show on expense form" accessibilityHint="Saved with the limit" value={showOnExpense} disabled={saving || busy}
        trackColor={{ false: colors.track, true: colors.accent }} thumbColor={colors.switchThumb} ios_backgroundColor={colors.track}
        onValueChange={withInteractionSound(value => { setShowOnExpense(value); clearError(); }, 'toggle')} />
    </View>
    <InfoHint text="Doesn't move wallet money" />
    {messages}
    {popups}
  </BulsaScreen>;

  const categoriesOpen = showCategories || allocations.length > 0;
  return <BulsaScreen header={header}
    footer={<BulsaButton title="Review" disabled={busy || categoryBusy} onPress={review} />}>
    <Text accessibilityRole="header" style={ui.title}>{initial ? 'Edit limit' : 'New limit'}</Text>
    <AmountCard label="Limit" value={amount} onChangeText={value => { setAmount(value); clearMessages(); }} editable={!busy} autoFocus={!initial} />
    <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={[ui.heading, { marginTop: 8 }]}>Repeats</Text>
      <SegmentedControl label="Repeats" options={cadences} value={cadence} disabled={busy} onChange={value => { setCadence(value); clearMessages(); }} />
      {pastRecurring || window ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <BulsaSymbol name={Icons.calendar} size={16} tintColor={colors.muted} accessible={false} />
        <Text style={[ui.caption, { flexShrink: 1 }]}>{pastRecurring ? timelineText : startsText}</Text>
      </View> : null}
    </View>
    {!pastRecurring && !window && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      <View style={{ flexGrow: 1, flexBasis: 140 * fontScale, minWidth: 0 }}>
        <DateChip label="Start date" prefix="Start" value={start} disabled={busy} onChange={value => { setStart(value); clearMessages(); }} />
      </View>
      <View style={{ flexGrow: 1, flexBasis: 140 * fontScale, minWidth: 0 }}>
        <DateChip label="End date" prefix="End" value={end} disabled={busy} onChange={value => { setEnd(value); clearMessages(); }} />
      </View>
    </View>}
    {initial && initial.cadence !== 'Custom' && cadence === 'Custom' && <InfoHint text="Your recurring limit resumes after these dates." />}

    {!categoriesOpen ? <View style={{ alignItems: 'flex-start' }}>
      <Chip kind="add" label="Limit a category (optional)" disabled={busy} onPress={() => { setShowCategories(true); setAdding(true); }} />
    </View> : <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={[ui.heading, { marginTop: 8 }]}>Categories</Text>
      {allocations.map(row => <View key={row.category} style={[ui.card, { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, paddingLeft: 16, paddingRight: 4 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={'Edit limit for ' + row.category} disabled={busy}
          onPress={withInteractionSound(() => { setCategory(row.category); setCategoryAmount(centavosInput(row.limitCentavos)); setAdding(true); clearMessages(); })}
          style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 48, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', gap: 12, opacity: pressed ? 0.65 : 1 })}>
          <IconTile icon={symbolFor(row.category)} />
          <Text style={[ui.body, { flexGrow: 1, flexShrink: 1, fontWeight: '500' }]}>{row.category}</Text>
          <Text style={[ui.body, { fontWeight: '600' }]}>{formatCentavos(row.limitCentavos)}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={'Remove limit for ' + row.category} disabled={busy}
          onPress={withInteractionSound(() => { setAllocations(allocations.filter(item => item !== row)); if (category === row.category) { setCategory(''); setCategoryAmount(''); } clearMessages(); })}
          style={({ pressed }) => ({ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.65 : 1 })}>
          <BulsaSymbol name={Icons.close} size={20} tintColor={colors.muted} accessible={false} />
        </Pressable>
      </View>)}
      {adding ? <View style={{ gap: 16 }}>
        <CategoryPicker kind="expense" value={category} onChange={value => { setCategory(value); clearMessages(); }} disabled={busy} onBusyChange={setCategoryBusy} />
        <AmountCard label="Category limit" value={categoryAmount} onChangeText={value => { setCategoryAmount(value); clearMessages(); }} editable={!busy} />
        <BulsaButton secondary disabled={busy || categoryBusy || !category} title="Add Category Limit" onPress={applyCategory} />
      </View> : <View style={{ alignItems: 'flex-start' }}>
        <Chip kind="add" label="Add category" disabled={busy} onPress={() => { setAdding(true); clearMessages(); }} />
      </View>}
    </View>}
    {messages}
    {confirmDiscard && <CenteredPopup plain onClose={() => setConfirmDiscard(false)} footer={<>
      <BulsaButton title="Keep Editing" onPress={() => setConfirmDiscard(false)} />
      <BulsaButton destructive title="Discard Changes" disabled={busy || categoryBusy} onPress={discardEdits} />
    </>}>
      <Text accessibilityRole="header" style={ui.heading}>Discard Changes?</Text>
      <Text style={ui.body}>Your limit changes haven’t been saved.</Text>
    </CenteredPopup>}
    {popups}
  </BulsaScreen>;
}

function ReviewRow({ label, value, disabled, onEdit, strong = false, last = false }: { label: string; value: string; disabled: boolean; onEdit: () => void; strong?: boolean; last?: boolean }) {
  const ui = useUI();
  const { colors } = useBulsaLook();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 8, borderBottomWidth: last ? 0 : 1, borderColor: colors.track }}>
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text style={ui.caption}>{label}</Text>
      <Text style={strong ? ui.heading : [ui.body, { fontWeight: '500' }]}>{value}</Text>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${label}`} disabled={disabled} onPress={withInteractionSound(onEdit)}
      style={({ pressed }) => [{ minHeight: 48, minWidth: 48, paddingHorizontal: 8, justifyContent: 'center' }, (pressed || disabled) && { opacity: 0.65 }]}>
      <Text style={ui.backLabel}>Edit</Text>
    </Pressable>
  </View>;
}
