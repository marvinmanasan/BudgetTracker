import { useState } from 'react';
import { Alert, Pressable, Switch, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BulsaScreen } from '../components/bulsa-screen';
import { BackButton, Field, ReadState, useUI } from '../components/bulsa-form';
import { BulsaButton } from '../components/bulsa-button';
import { BudgetCalendar } from '../components/budget-calendar';
import { CategoryPicker } from '../components/category-picker';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useSpendingLimits } from '../hooks/use-spending-limits';
import { useSaveAction } from '../hooks/use-ledger';
import { useCurrentDate } from '../hooks/use-current-date';
import { centavosInput } from '../lib/editing';
import { displayDate, parseDisplayDate } from '../lib/display-date';
import { newRecordId, parseBalance } from '../lib/form-money';
import { formatCentavos } from '../lib/money';
import { limitAllocations, limitCadences, limitWindow, type LimitCadence, type SpendingLimit } from '../lib/spending-limits';
import { deleteSpendingLimit, saveSpendingLimit } from '../storage/spending-limits';

export default function SpendingLimitScreen() {
  const { id, amount: startingAmount } = useLocalSearchParams<{ id?: string; amount?: string }>();
  const state = useSpendingLimits();
  const initial = state.rules.find(rule => rule.id === id);
  if (state.error || state.loading && !initial || id && !initial) {
    return <BulsaScreen header={<BackButton />}><ReadState loading={state.loading}
      error={state.error || (!state.loading ? 'This limit is no longer available.' : '')} retry={state.reload} /></BulsaScreen>;
  }
  return <LimitForm key={id ?? 'new'} initial={initial} startingAmount={startingAmount} />;
}

function LimitForm({ initial, startingAmount }: { initial?: SpendingLimit; startingAmount?: string }) {
  const router = useRouter();
  const ui = useUI();
  const today = useCurrentDate();
  const { colors, preferences, saving, save } = useBulsaTheme();
  const { busy, error, run } = useSaveAction();
  const [id] = useState(() => newRecordId('limit'));
  const [cadence, setCadence] = useState<LimitCadence>(initial?.cadence ?? 'Monthly');
  const [amount, setAmount] = useState(initial ? centavosInput(initial.limitCentavos) : startingAmount ?? '');
  const [start, setStart] = useState(displayDate(initial?.startDate ?? today));
  const [end, setEnd] = useState(displayDate(initial?.endDate ?? today));
  const [allocations, setAllocations] = useState(() => initial ? limitAllocations(initial) : []);
  const [category, setCategory] = useState('');
  const [categoryAmount, setCategoryAmount] = useState('');
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [issue, setIssue] = useState('');
  const [settingError, setSettingError] = useState('');
  const pastRecurring = !!initial && initial.cadence !== 'Custom' && !!initial.endDate && initial.endDate < today;
  const timelines = initial && (initial.cadence === 'Custom' || pastRecurring) ? [[initial.cadence]]
    : [limitCadences.slice(0, 2), limitCadences.slice(2)];
  const window = cadence === 'Custom' ? null : limitWindow(cadence, today);
  const starts = initial?.cadence === cadence && window
    ? (initial.startDate > window.startDate ? initial.startDate : window.startDate)
    : today;

  function categoryDraft() {
    if (!category && !categoryAmount) return allocations;
    const value = parseBalance(categoryAmount);
    if (!category || category === 'Everything Else' || value === null || value < 0) {
      throw new Error('Choose a category and enter its limit.');
    }
    return [...allocations.filter(row => row.category !== category), { category, limitCentavos: value }];
  }

  async function saveLimit() {
    const success = await run(async () => {
      const limitCentavos = parseBalance(amount);
      if (limitCentavos === null || limitCentavos < 0) throw new Error('Enter a spending limit of zero or more.');
      const custom = cadence === 'Custom';
      const editExisting = initial && (pastRecurring || (custom && initial.cadence === 'Custom'));
      const draft = {
        id: editExisting ? initial.id : id, cadence, limitCentavos,
        startDate: custom ? parseDisplayDate(start) : pastRecurring ? initial.startDate : today,
        endDate: custom ? parseDisplayDate(end) : pastRecurring ? initial.endDate : null,
        allocations: JSON.stringify(categoryDraft()),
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

  return <BulsaScreen header={<View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
    <BackButton disabled={busy} />
    {initial && <Pressable accessibilityRole="button" accessibilityLabel="Delete spending limit" disabled={busy}
      onPress={confirmDelete} style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft }}>
      <SymbolView name={{ ios: 'trash', android: 'delete', web: 'delete' }} size={22} tintColor={colors.warning} accessible={false} />
    </Pressable>}
  </View>}>
    <Text style={ui.title}>{initial ? 'Edit spending limit' : 'Set a spending limit'}</Text>
    <Field label="Spending limit (PHP)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" editable={!busy} />
    <Text style={ui.heading}>Timeline</Text>
    <View style={{ gap: 8 }}>
      {timelines.map(row => <View key={row[0]} style={{ flexDirection: 'row', gap: 8 }}>
        {row.map(item => <View key={item} style={{ flex: 1 }}>
          <BulsaButton secondary selected={cadence === item} disabled={busy} title={item} onPress={() => setCadence(item)} />
        </View>)}
      </View>)}
    </View>
    {pastRecurring ? <Text style={ui.caption}>{displayDate(initial.startDate)} ? {displayDate(initial.endDate!)}</Text>
      : window ? <Text style={ui.caption}>Repeats {cadence.toLowerCase()} · {displayDate(starts)} – {displayDate(window.endDate)}</Text> : <View style={ui.card}>
      <Field grouped label="Start date (MM-DD-YYYY)" value={start} onChangeText={setStart} editable={!busy} maxLength={10}
        action={<BudgetCalendar label="Choose start date" value={start} onChange={setStart} disabled={busy} />} />
      <Field grouped label="End date (MM-DD-YYYY)" value={end} onChangeText={setEnd} editable={!busy} maxLength={10}
        action={<BudgetCalendar label="Choose end date" value={end} onChange={setEnd} disabled={busy} />} />
    </View>}
    {initial && initial.cadence !== 'Custom' && cadence === 'Custom' &&
      <Text style={ui.caption}>Your recurring limit resumes after these dates.</Text>}
    <View style={{ gap: 12 }}>
      <Text style={ui.heading}>Category limits <Text style={ui.caption}>(optional)</Text></Text>
      {allocations.map(row => <View key={row.category} style={ui.row}>
        <Text style={ui.body}>{row.category} · {formatCentavos(row.limitCentavos)}</Text>
        <BulsaButton secondary title="Edit" accessibilityLabel={'Edit limit for ' + row.category} disabled={busy}
          onPress={() => { setCategory(row.category); setCategoryAmount(centavosInput(row.limitCentavos)); }} />
        <BulsaButton secondary title="Remove" accessibilityLabel={'Remove limit for ' + row.category} disabled={busy}
          onPress={() => { setAllocations(allocations.filter(item => item !== row)); if (category === row.category) { setCategory(''); setCategoryAmount(''); } }} />
      </View>)}
      <CategoryPicker kind="expense" value={category} onChange={setCategory} disabled={busy} onBusyChange={setCategoryBusy} />
      <Field label="Category limit (PHP)" value={categoryAmount} onChangeText={setCategoryAmount} keyboardType="decimal-pad" editable={!busy} />
      <BulsaButton secondary disabled={busy || categoryBusy || !category} title="Apply category limit" onPress={() => {
        try { setAllocations(categoryDraft()); setCategory(''); setCategoryAmount(''); setIssue(''); }
        catch (cause) { setIssue(cause instanceof Error ? cause.message : 'Check this category limit.'); }
      }} />
      {!!issue && <Text accessibilityLiveRegion="polite" style={ui.error}>{issue}</Text>}
    </View>
    <View style={[ui.row, { justifyContent: 'space-between' }]}>
      <Text style={ui.body}>Show on expense form</Text>
      <Switch accessibilityLabel="Show on expense form" value={preferences.showMonthlyLimitOnExpense} disabled={saving || busy}
        trackColor={{ false: colors.track, true: colors.accent }} onValueChange={async value => {
          setSettingError(await save({ showMonthlyLimitOnExpense: value }) ? '' : 'Could not save this choice.');
        }} />
    </View>
    {!!settingError && <Text style={ui.error}>{settingError}</Text>}
    {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
    <BulsaButton title={busy ? 'Saving…' : 'Save limit'} disabled={busy || categoryBusy} onPress={() => void saveLimit()} />
  </BulsaScreen>;
}
