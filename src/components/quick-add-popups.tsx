import { useCallback, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { headingText } from '../constants/type';
import { useSharedResource } from '../hooks/shared-data';
import { refreshAllSharedData } from '../hooks/shared-store';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useCategoryIcons } from '../hooks/use-category-icons';
import { choicesResource } from '../hooks/use-choices';
import { useResponsive } from '../hooks/use-responsive';
import { PRESET_CHOICES } from '../lib/choices';
import { newRecordId } from '../lib/form-money';
import { parseAmountToCentavos } from '../lib/money';
import { QUICK_ADD_NAME_MAX_LENGTH, shortPesos, validateQuickAdd } from '../lib/quick-adds';
import { feedback } from '../services/feedback';
import { addChoice } from '../storage/choices';
import type { QuickAddChip, QuickAddInput } from '../storage/quick-adds';
import { SheetAmount, SheetField, SheetTop } from './bottom-sheet';
import { BulsaButton } from './bulsa-button';
import { CenteredPopup } from './centered-popup';
import { ChoiceChipGroups } from './choice-chip-groups';
import { ChoiceEditor } from './choice-editor';
import { HueTile, quickAddTile } from './overview-parts';

const NO_PRICE = 'Enter an amount above ₱0.';
const messageOf = (cause: unknown) => cause instanceof Error ? cause.message : 'Could not save. Try again.';
/** "13" or "14.50", as the field shows it. */
const amountInput = (centavos: number) => (centavos / 100).toFixed(2).replace(/\.00$/, '');

/** One save at a time, with its error under the field. The pop-up closes when the save worked. */
function useSaving() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  function run(work: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    work().catch(cause => { feedback('error'); setError(messageOf(cause)); }).finally(() => { pending.current = false; setBusy(false); });
  }
  return { busy, error, setError, run };
}

/** Asked once for a starter chip, before its first save, and when a chip is held. */
export function QuickPricePopup({ chip, walletName, once = false, onSave, onClose }: { /** For one expense only: the chip keeps its price. */ once?: boolean; chip: QuickAddChip; walletName: string; onSave: (amountCentavos: number) => Promise<void>; onClose: () => void }) {
  const { colors: C } = useBulsaLook(), { fontScale } = useResponsive();
  const { symbolFor } = useCategoryIcons();
  const [bad, setBad] = useState(false);
  const [amount, setAmount] = useState(() => amountInput(chip.amountCentavos));
  const { busy, error, setError, run } = useSaving();
  function save() {
    const centavos = parseAmountToCentavos(amount);
    if (!centavos) { feedback('error'); setBad(true); return; }
    run(() => onSave(centavos));
  }
  return <CenteredPopup plain busy={busy} onClose={onClose} footer={<>
    <BulsaButton title={busy ? 'Saving…' : 'Save'} disabled={busy} onPress={save} />
    <BulsaButton secondary title="Cancel" disabled={busy} sound="close" onPress={onClose} />
  </>}>
    <View style={styles.top}>
      <HueTile {...quickAddTile(chip.name, chip.category, symbolFor)} />
      <View style={styles.grow}>
        <Text accessibilityRole="header" style={[styles.heading, headingText(C, fontScale), { color: C.text }]}>{once ? `${chip.name}, just this once` : `Set your ${chip.name} price`}</Text>
        {!!walletName && <Text style={[styles.small, { color: C.muted }]}>Paid from {walletName}</Text>}
      </View>
    </View>
    <SheetAmount autoFocus value={amount} editable={!busy} issue={bad ? NO_PRICE : undefined} returnKeyType="done" onSubmitEditing={save} onChangeText={text => { setAmount(text); setBad(false); setError(''); }} />
    <Text style={[styles.small, { color: C.muted }]}>{once ? `Its usual price stays ${shortPesos(chip.amountCentavos)}.` : 'Asked only once. Next time, one tap saves it.'}</Text>
    {!!error && <Text accessibilityLiveRegion="polite" style={[styles.small, { color: C.warning }]}>{error}</Text>}
  </CenteredPopup>;
}

/** A new quick add, or a change to one. chip: null for a new one. */
export function QuickAddForm({ chip, chips, onSave, onClose }: { chip: QuickAddChip | null; chips: readonly QuickAddChip[]; onSave: (chip: QuickAddInput) => Promise<void>; onClose: () => void }) {
  const { colors: C } = useBulsaLook();
  const { data: custom } = useSharedResource(choicesResource('expense'));
  const [id] = useState(() => chip?.id ?? newRecordId('chip'));
  const [name, setName] = useState(chip?.name ?? '');
  const [amount, setAmount] = useState(() => chip ? amountInput(chip.amountCentavos) : '');
  const [category, setCategory] = useState(chip && !chip.needsCategory ? chip.category : '');
  const [issue, setIssue] = useState<'name' | 'amount' | 'category' | null>(null);
  const { busy, error, setError, run } = useSaving();
  // A new category is saved by itself, before the quick add, and is chosen at once.
  const [making, setMaking] = useState(false);
  const made = useSaving();
  const make = (newName: string, icon: string | null) => made.run(async () => {
    await addChoice({ id: newRecordId('choice'), kind: 'expense', name: newName, icon });
    await refreshAllSharedData();
    pick(newName);
    setMaking(false);
  });
  const clear = () => { setIssue(null); setError(''); };
  const wrong = (field: NonNullable<typeof issue>) => { feedback('error'); setError(''); setIssue(field); };

  function save() {
    const amountCentavos = parseAmountToCentavos(amount);
    if (!name.trim()) return wrong('name');
    if (!amountCentavos) return wrong('amount');
    if (!category) return wrong('category');
    run(async () => {
      const ready = validateQuickAdd({ id, name, category, amountCentavos, position: chip?.position ?? chips.length, confirmed: true }, chips);
      await onSave({ id, name: ready.name, category, amountCentavos });
    });
  }
  const pick = useCallback((next: string) => { setCategory(next); setIssue(null); setError(''); }, [setError]);
  const names = [...PRESET_CHOICES.expense, ...(custom ?? []).map(item => item.name)];
  const lost = chip?.needsCategory && !category;
  return <CenteredPopup plain busy={busy} onClose={onClose} footer={<BulsaButton title={busy ? 'Saving…' : chip ? 'Save' : 'Add'} disabled={busy} onPress={save} />}>
    <SheetTop title={chip ? `Edit ${chip.name}` : 'New quick add'} disabled={busy} onClose={onClose} />
    <SheetField label="Name" value={name} issue={issue === 'name' ? 'Enter a name.' : undefined} editable={!busy} maxLength={QUICK_ADD_NAME_MAX_LENGTH} returnKeyType="next" autoFocus={!chip}
      onChangeText={text => { setName(text); clear(); }} />
    <View style={styles.category}>
      <Text accessibilityLiveRegion="polite" style={[styles.label, { color: issue === 'category' || lost ? C.warning : C.text }]}>
        {lost ? 'Its category was deleted. Choose a new one.' : issue === 'category' ? 'Choose a category.' : 'Category'}</Text>
      <ChoiceChipGroups label="Category" sections={[{ options: names.map(item => ({ id: item, name: item })) }]} value={category} disabled={busy} onChange={pick}
        add={{ label: 'New category', onPress: () => { made.setError(''); setMaking(true); } }} />
    </View>
    <SheetAmount value={amount} editable={!busy} issue={issue === 'amount' ? NO_PRICE : undefined} returnKeyType="done" onSubmitEditing={save} onChangeText={text => { setAmount(text); clear(); }} />
    {!!error && <Text accessibilityLiveRegion="polite" style={[styles.small, { color: C.warning }]}>{error}</Text>}
    {making && <ChoiceEditor kind="expense" busy={made.busy} error={made.error} onSave={make} onClose={() => setMaking(false)} />}
  </CenteredPopup>;
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grow: { flex: 1, minWidth: 0 },
  small: { fontSize: 14, lineHeight: 20 },
  category: { gap: 10 },
  label: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  heading: { flexShrink: 1 },
});
