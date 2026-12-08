import { useRouter, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Text, View } from 'react-native';
import { getChoices } from '../storage/choices';
import { saveCategoryAllocations, type CategoryPlan } from '../storage/categories';
import { PRESET_CHOICES } from '../lib/choices';
import { centavosInput } from '../lib/editing';
import { parseBalance } from '../lib/form-money';
import { formatCentavos } from '../lib/money';
import { monthName } from '../lib/display-date';
import { useLedger, useSaveAction } from '../hooks/use-ledger';
import { BulsaScreen } from './bulsa-screen';
import { BulsaButton } from './bulsa-button';
import { BackButton, Field, useUI } from './bulsa-form';
import { ChoiceChipGroups } from './choice-chip-groups';
import { CenteredPopup } from './centered-popup';

export function CategoryLimitForm({ month, initial, sourceError, sourceLoading, retry }: { month: string; initial: CategoryPlan; sourceError: string; sourceLoading: boolean; retry: () => void }) {
  const router = useRouter();
  const ui = useUI();
  const [original] = useState(initial);
  const [rows] = useState(() => original.allocations.map(a => ({ category: a.category, amount: centavosInput(a.limitCentavos) })));
  const [category, setCategory] = useState(''), [amount, setAmount] = useState('');
  const [custom, setCustom] = useState<string[]>([]), [choicesError, setChoicesError] = useState('');
  const [draftError, setDraftError] = useState('');
  const [editing, setEditing] = useState(false);
  const mounted = useRef(false);
  const { data } = useLedger();
  const { busy, error, run } = useSaveAction();
  const blocked = busy || sourceLoading || !!sourceError;
  const readChoices = useCallback(async () => {
    try { const next = await getChoices('expense'); if (mounted.current) { setCustom(next.map(c => c.name)); setChoicesError(''); } }
    catch (cause) { if (mounted.current) setChoicesError(cause instanceof Error ? cause.message : 'Could not read choices.'); }
  }, []);
  useEffect(() => { mounted.current = true; let active = true; void getChoices('expense').then(next => { if (active) setCustom(next.map(c => c.name)); }).catch(cause => { if (active) setChoicesError(cause instanceof Error ? cause.message : 'Could not read choices.'); }); return () => { active = false; mounted.current = false; }; }, []);
  useFocusEffect(useCallback(() => { const sub = BackHandler.addEventListener('hardwareBackPress', () => busy); return () => sub.remove(); }, [busy]));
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
  const cap = original.limitCentavos;
  const allocated = rows.reduce((sum, row) => sum + BigInt(parseBalance(row.amount) ?? 0), 0n);
  async function save(nextRows = rows) {
    const saved = await run(() => saveCategoryAllocations(month, nextRows.map(row => ({ category: row.category, limitCentavos: parseBalance(row.amount)! })), 'bulsa.db', original.signature));
    if (saved) router.back();
  }
  function saveCategory() {
    const cents = parseBalance(amount);
    if (!category || cents === null || cents < 0) { setDraftError('Choose a category and enter zero or more.'); return; }
    const next = [...rows.filter(row => row.category !== category), { category, amount }];
    const sum = next.reduce((total, row) => total + BigInt(parseBalance(row.amount)!), 0n);
    if (cap === null || sum > BigInt(cap)) { setDraftError('Category limits cannot exceed the monthly limit.'); return; }
    setDraftError('');
    void save(next);
  }
  function openEditor(name = '', value = '') { setCategory(name); setAmount(value); setDraftError(''); setEditing(true); }
  function closeEditor() { if (busy) return; setCategory(''); setAmount(''); setDraftError(''); setEditing(false); }
  const leftOver = cap === null ? null : allocated <= BigInt(cap) ? formatCentavos(Number(BigInt(cap) - allocated)) : 'Allocations exceed monthly limit';
  // Layout: the month's numbers first, then the saved limits, then one button that opens the picker in a popup.
  return <BulsaScreen header={<BackButton disabled={busy} />}>
    <View style={{ gap: 4 }}>
      <Text style={ui.caption}>{monthName(month)}</Text>
      <Text style={ui.title}>Category Limits</Text>
    </View>
    {!!sourceError && <><Text style={ui.error}>{sourceError}</Text><BulsaButton secondary title="Try Again" disabled={busy} onPress={retry} /></>}
    {cap === null ? <><Text style={ui.body}>Set a monthly limit first.</Text><BulsaButton title="Set Monthly Limit" onPress={() => router.push({ pathname: '/monthly-limit', params: { month } })} /></> : <>
      <View style={ui.card}>
        <Text style={ui.body}>Monthly Limit: {formatCentavos(cap)}</Text>
        <Text style={ui.body}>Everything Else: {leftOver}</Text>
        <Text style={ui.caption}>Everything Else receives the amount left in your monthly plan.</Text>
      </View>
      {rows.map(row => <View key={row.category} style={[ui.card, { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }]}>
        <View style={{ flex: 1, minWidth: 140, gap: 2 }}>
          <Text style={[ui.body, { fontWeight: '600' }]}>{row.category}</Text>
          <Text style={ui.caption}>{row.amount} PHP</Text>
        </View>
        <BulsaButton secondary title="Edit Allocation" accessibilityLabel={'Edit limit for ' + row.category} disabled={blocked} onPress={() => openEditor(row.category, row.amount)} />
        <BulsaButton secondary title="Remove Allocation" accessibilityLabel={'Remove limit for ' + row.category} disabled={blocked} onPress={() => void save(rows.filter(r => r.category !== row.category))} />
      </View>)}
      {!!error && !editing && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
      <BulsaButton title="Add Category Limit" disabled={blocked} onPress={() => openEditor()} />
    </>}
    <BulsaButton secondary title="Cancel" disabled={busy} onPress={() => router.back()} />
    {editing && cap !== null && <CenteredPopup busy={busy} onClose={closeEditor}>
      <Text style={ui.heading}>Choose Category</Text>
      <ChoiceChipGroups label="Category Limit Categories" sections={sections} value={category} disabled={blocked} onChange={setCategory} />
      {!!choicesError && <><Text style={ui.error}>{choicesError}</Text><BulsaButton secondary title="Reload Choices" disabled={blocked} onPress={() => void readChoices()} /></>}
      <Field label="Category Limit (PHP)" value={amount} onChangeText={setAmount} editable={!blocked} keyboardType="decimal-pad" placeholder="0.00" />
      {!!draftError && <Text accessibilityLiveRegion="polite" style={ui.error}>{draftError}</Text>}{!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
      <BulsaButton title={busy ? 'Saving…' : 'Save Category Limit'} disabled={blocked} onPress={saveCategory} />
    </CenteredPopup>}
  </BulsaScreen>;
}
