import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, Text, View, type ScrollView } from 'react-native';
import { getChoices } from '../storage/choices';
import { saveCategoryAllocations, type CategoryPlan } from '../storage/categories';
import { PRESET_CHOICES, limitCategory } from '../lib/choices';
import { centavosInput } from '../lib/editing';
import { parseBalance } from '../lib/form-money';
import { formatCentavos, spendingLimitProgressPercent, spendingLimitStatus } from '../lib/money';
import { monthName } from '../lib/display-date';
import { useLedger, useSaveAction } from '../hooks/use-ledger';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useCategoryIcons } from '../hooks/use-category-icons';
import { useSafeRouter } from '../hooks/use-safe-router';
import { useResponsive } from '../hooks/use-responsive';
import { RealMoney } from './flow-parts';
import { useDiscardGuard } from '../hooks/use-discard-guard';
import { BulsaScreen } from './bulsa-screen';
import { BulsaButton } from './bulsa-button';
import { BackButton, useUI } from './bulsa-form';
import { AmountCard, Chip, ChipGrid, IconTile, Icons } from './bulsa-ui';
import { SoftButton, SpendingProgress } from './monthly-limit-notice';
import { showSavedMessage } from './saved-toast';
import { UndoBar } from './undo-notice';
import { feedback } from '../services/feedback';

// Category limits (Budgets-CategoryLimits draft): how much of the monthly limit the categories use,
// one row per category limit with its spending bar, an "Add limit" chip for categories spent on
// without a limit, and an add sheet (category chips + Limit + Save). Each save or remove writes once,
// closes the sheet and refreshes this screen in place; leaving is by Back only.
export function CategoryLimitForm({ month, initial, sourceError, sourceLoading, retry }: { month: string; initial: CategoryPlan; sourceError: string; sourceLoading: boolean; retry: () => Promise<void> | void }) {
  const router = useSafeRouter();
  const ui = useUI();
  const { colors: C } = useBulsaTheme();
  const { contentWidth, fontScale } = useResponsive();
  // Beside the icon tile, inside the card.
  const rowRoom = contentWidth - 44 - Math.ceil(40 * Math.min(1.5, fontScale));
  const { symbolFor, renames } = useCategoryIcons();
  // The plan shown is the latest one, except while the sheet is open: then it stays the plan the
  // sheet opened on, so its save is checked against what the user saw (a changed plan is not overwritten).
  const [opened, setOpened] = useState<CategoryPlan | null>(null);
  const original = opened ?? initial;
  const rows = useMemo(() => original.allocations.map(a => ({ category: a.category, amount: centavosInput(a.limitCentavos) })), [original]);
  const [category, setCategory] = useState(''), [amount, setAmount] = useState('');
  const [custom, setCustom] = useState<string[]>([]), [choicesError, setChoicesError] = useState('');
  const [draftError, setDraftError] = useState('');
  const [editing, setEditing] = useState(false);
  // What the sheet opened with, so an untouched sheet can be left without asking.
  const [editStart, setEditStart] = useState({ category: '', amount: '' });
  // Limits removed on this visit, newest last. Undo puts back one at a time.
  const [removed, setRemoved] = useState<{ category: string; amount: string }[]>([]);
  const mounted = useRef(false);
  // Opening the sheet brings it into view: its top to pick a category, or its amount once one is picked.
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null), sheetTop = useRef<number | null>(null);
  function showSheet(picked: boolean) {
    if (picked) scroll.current?.scrollToEnd({ animated: true });
    else scroll.current?.scrollTo({ y: Math.max(0, (sheetTop.current ?? 0) - 12), animated: true });
  }
  const { data, error: readError, reload } = useLedger();
  const { busy, error, run, clearError } = useSaveAction();
  const blocked = busy || sourceLoading || !!sourceError;
  // Only a typed draft in the open sheet can be lost by leaving.
  const { discardPopup } = useDiscardGuard(editing && (category !== editStart.category || amount !== editStart.amount), { busy });
  const readChoices = useCallback(async () => {
    try { const next = await getChoices('expense'); if (mounted.current) { setCustom(next.map(c => c.name)); setChoicesError(''); } }
    catch (cause) { if (mounted.current) setChoicesError(cause instanceof Error ? cause.message : 'Could not read choices.'); }
  }, []);
  useEffect(() => { mounted.current = true; let active = true; void getChoices('expense').then(next => { if (active) setCustom(next.map(c => c.name)); }).catch(cause => { if (active) setChoicesError(cause instanceof Error ? cause.message : 'Could not read choices.'); }); return () => { active = false; mounted.current = false; }; }, []);
  // Hardware Back closes the inline add/edit editor first (same as closeEditor), then leaves the screen.
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (busy) return true;
      if (editing) { setCategory(''); setAmount(''); setDraftError(''); setEditing(false); setOpened(null); return true; }
      return false;
    });
    return () => sub.remove();
  }, [busy, editing]));
  // Built once per source change, not on every keystroke in the amount field.
  // It scans every expense for previously used category names.
  const sections = useMemo(() => {
    const options = [...new Set([...PRESET_CHOICES.expense, ...custom, ...rows.map(r => r.category), ...(data?.transactions.filter(t => t.type === 'expense').map(t => t.category) ?? [])])].filter(name => name.trim().toLowerCase() !== 'everything else');
    const presetNames = new Set(PRESET_CHOICES.expense);
    const customNames = new Set(custom);
    return [
      { options: options.filter(name => presetNames.has(name)).map(name => ({ id: `preset-${name}`, name })) },
      { title: 'Your Custom Categories', options: options.filter(name => customNames.has(name) && !presetNames.has(name)).map(name => ({ id: `custom-${name}`, name })) },
      { title: 'Previously Used Categories', options: options.filter(name => !presetNames.has(name) && !customNames.has(name)).map(name => ({ id: `previous-${name}`, name })) },
    ];
  }, [custom, rows, data]);
  // This month's spending per category, for each row's bar.
  const spending = useMemo(() => {
    const totals = new Map<string, number>();
    const limits = new Set(rows.map(row => row.category));
    for (const record of data?.transactions ?? []) {
      if (record.type !== 'expense' || !record.date.startsWith(month + '-')) continue;
      const name = limitCategory(record.category, limits, renames);
      totals.set(name, (totals.get(name) ?? 0) + record.amountCentavos);
    }
    return totals;
  }, [data, month, rows, renames]);
  const cap = original.limitCentavos;
  const allocated = rows.reduce((sum, row) => sum + BigInt(parseBalance(row.amount) ?? 0), 0n);
  // Saving or removing stays here: the sheet closes, the plan is read again and a short message shows.
  async function save(nextRows: typeof rows, message?: string) {
    const saved = await run(async () => {
      await saveCategoryAllocations(month, nextRows.map(row => ({ category: row.category, limitCentavos: parseBalance(row.amount)! })), 'bulsa.db', original.signature);
      await retry();
    });
    if (!saved) return false;
    setCategory(''); setAmount(''); setDraftError(''); setEditing(false); setOpened(null);
    // A category that has a limit again no longer needs its Undo.
    setRemoved(list => list.filter(item => !nextRows.some(row => row.category === item.category)));
    if (message) showSavedMessage(message);
    return true;
  }
  async function remove(row: typeof rows[number]) {
    if (!await save(rows.filter(r => r.category !== row.category))) return;
    setRemoved(list => [...list, row]);
    feedback('success');
  }
  function saveCategory() {
    const cents = parseBalance(amount);
    if (!category || cents === null || cents < 0) { setDraftError('Choose a category and enter zero or more.'); return; }
    const next = [...rows.filter(row => row.category !== category), { category, amount }];
    const sum = next.reduce((total, row) => total + BigInt(parseBalance(row.amount)!), 0n);
    if (cap === null || sum > BigInt(cap)) { setDraftError('Category limits cannot exceed the monthly limit.'); return; }
    setDraftError('');
    void save(next, 'Category limit saved.');
  }
  function openEditor(name = '', value = '') { clearError(); setOpened(original); setEditStart({ category: name, amount: value }); setCategory(name); setAmount(value); setDraftError(''); setEditing(true); if (editing) showSheet(!!name); else sheetTop.current = null; }
  function closeEditor() { if (busy) return; setCategory(''); setAmount(''); setDraftError(''); setEditing(false); setOpened(null); }
  const limited = new Set(rows.map(row => row.category));
  const unlimited = [...spending.keys()].filter(name => !limited.has(name) && name.trim().toLowerCase() !== 'everything else');
  const share = cap === null ? 0 : spendingLimitProgressPercent(Number(allocated <= BigInt(cap) ? allocated : BigInt(cap)), cap);
  const last = removed.at(-1);
  const footer = cap === null ? null : editing
    ? <BulsaButton title={busy ? 'Saving…' : 'Save'} accessibilityLabel="Save Category Limit" disabled={blocked} onPress={saveCategory} />
    : <>
      {last && <UndoBar message={`${last.category} limit removed · ${formatCentavos(parseBalance(last.amount) ?? 0)}`} error={error} busy={blocked}
        onUndo={() => void save([...rows, last], 'Category limit restored.')} onDismiss={() => { clearError(); setRemoved([]); }} />}
      <BulsaButton title="Add Category Limit" disabled={blocked} onPress={() => openEditor()} />
    </>;
  return <BulsaScreen scrollRef={scroll} header={<BackButton disabled={busy} />} footer={footer}>
    <View style={{ gap: 4 }}>
      <Text style={ui.caption}>{monthName(month)}</Text>
      <Text accessibilityRole="header" style={ui.title}>Category limits</Text>
    </View>
    {!!sourceError && <><Text style={ui.error}>{sourceError}</Text><BulsaButton secondary title="Try Again" disabled={busy} onPress={retry} /></>}
    {cap === null ? <><Text style={ui.body}>Set a monthly limit first.</Text><BulsaButton title="Set Monthly Limit" onPress={() => router.push({ pathname: '/monthly-limit', params: { month } })} /></> : <>
      <View style={[ui.card, { padding: 16, gap: 12 }]}>
        <Text style={[ui.body, { color: C.muted }]}>
          <Text style={{ color: C.text, fontWeight: '700' }}>{formatCentavos(Number(allocated))}</Text> of {formatCentavos(cap)} limit used by categories
        </Text>
        <View accessible accessibilityRole="progressbar" accessibilityLabel="Monthly limit given to categories"
          accessibilityValue={{ min: 0, max: 100, now: share, text: `${formatCentavos(Number(allocated))} of ${formatCentavos(cap)}` }}
          style={{ height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: C.track }}>
          <View style={{ height: '100%', width: `${share}%`, backgroundColor: allocated > BigInt(cap) ? C.warning : C.progress }} />
        </View>
        {allocated > BigInt(cap) && <Text style={ui.error}>Category limits are above the monthly limit.</Text>}
      </View>
      {(rows.length > 0 || unlimited.length > 0) && <View style={[ui.card, { paddingHorizontal: 16, paddingVertical: 0, gap: 0 }]}>
        {rows.map((row, index) => {
          const limit = parseBalance(row.amount) ?? 0;
          const spent = spending.get(row.category) ?? 0;
          return <View key={row.category} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16, borderTopWidth: index ? 1 : 0, borderColor: C.track }}>
            <IconTile icon={symbolFor(row.category)} />
            <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
                <Text style={[ui.body, { fontWeight: '500', flexShrink: 1 }]}>{row.category}</Text>
                <RealMoney centavos={limit} maxWidth={rowRoom} />
              </View>
              {!!data && <SpendingProgress label={`${row.category} limit used`} spent={spent} limit={limit} />}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                <Text style={[ui.caption, { flexGrow: 1 }, spent > limit && { color: C.warning }]}>{data ? `${formatCentavos(spent)} spent${spent > limit ? ` · ${spendingLimitStatus(limit - spent)}` : ''}` : ''}</Text>
                <Chip kind="value" icon={Icons.edit} label="Edit" accessibilityLabel={'Edit limit for ' + row.category} disabled={blocked} onPress={() => openEditor(row.category, row.amount)} />
                <Chip kind="value" icon={Icons.trash} label="Remove" accessibilityLabel={'Remove limit for ' + row.category} disabled={blocked} onPress={() => void remove(row)} />
              </View>
            </View>
          </View>;
        })}
        {unlimited.map((name, index) => <View key={name} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, minHeight: 68, paddingVertical: 8, borderTopWidth: rows.length || index ? 1 : 0, borderColor: C.track }}>
          <IconTile icon={symbolFor(name)} />
          <Text style={[ui.body, { flex: 1, minWidth: 96, fontWeight: '500' }]}>{name}</Text>
          <Chip kind="add" label="Add limit" accessibilityLabel={'Add limit for ' + name} disabled={blocked} onPress={() => openEditor(name)} />
        </View>)}
      </View>}
      {/* Without the records, a row shows no spending instead of a wrong ₱0.00. */}
      {!!readError && <><Text style={ui.error}>{readError}</Text><BulsaButton secondary disabled={busy} title="Refresh Spending" onPress={() => void reload()} /></>}
      {!!error && !editing && !last && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
      {editing && <>
        <SoftButton icon={Icons.plus} title="Add category limit" expanded disabled={busy} onPress={closeEditor} accessibilityLabel="Close Add Category Limit" />
        <View style={[ui.card, { padding: 16, gap: 16 }]} onLayout={event => { const opening = sheetTop.current === null; sheetTop.current = event.nativeEvent.layout.y; if (opening) showSheet(!!category); }}>
          <Text accessibilityRole="header" style={ui.heading}>{rows.some(row => row.category === category) ? `Edit ${category}` : 'Add category limit'}</Text>
          {sections.filter(section => section.options.length > 0).map((section, index) => <View key={section.title ?? `choices-${index}`} accessibilityRole="radiogroup" accessibilityLabel={section.title ?? 'Category Limit Categories'} style={{ gap: 8 }}>
            {!!section.title && <Text accessibilityRole="header" style={ui.caption}>{section.title}</Text>}
            <ChipGrid max={3}>{section.options.map(option => <Chip key={option.id} stacked label={option.name} icon={symbolFor(option.name)}
              selected={category === option.name} disabled={blocked} onPress={() => { setCategory(option.name); setDraftError(''); clearError(); showSheet(true); }} />)}</ChipGrid>
          </View>)}
          {!!choicesError && <><Text style={ui.error}>{choicesError}</Text><BulsaButton secondary title="Reload Choices" disabled={blocked} onPress={() => void readChoices()} /></>}
          <AmountCard label="Limit" value={amount} onChangeText={value => { setAmount(value); setDraftError(''); clearError(); }} editable={!blocked} />
          {!!draftError && <Text accessibilityLiveRegion="polite" style={ui.error}>{draftError}</Text>}{!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
        </View>
      </>}
    </>}
    {discardPopup}
  </BulsaScreen>;
}
