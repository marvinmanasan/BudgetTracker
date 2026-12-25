import { useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { showSaved } from '../hooks/daily-store';
import { useSharedResource } from '../hooks/shared-data';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useCategoryIcons } from '../hooks/use-category-icons';
import { choicesResource } from '../hooks/use-choices';
import { useResponsive } from '../hooks/use-responsive';
import { PRESET_CHOICES } from '../lib/choices';
import { newRecordId } from '../lib/form-money';
import { parseAmountToCentavos } from '../lib/money';
import { QUICK_ADD_NAME_MAX_LENGTH, validateQuickAdd } from '../lib/quick-adds';
import { estimateTextWidth, shouldStack } from '../lib/responsive';
import { feedback, typingSound } from '../services/feedback';
import { addChoice, getChoices } from '../storage/choices';
import type { QuickAddChip, QuickAddInput } from '../storage/quick-adds';
import { BulsaButton } from './bulsa-button';
import { useUI } from './bulsa-form';
import { AmountCard, Chip } from './bulsa-ui';
import { CenteredPopup } from './centered-popup';
import { ChoiceChipGroups } from './choice-chip-groups';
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

/** Save and Cancel beside each other, or one above the other with large text. */
function Buttons({ save, busy, onSave, onClose }: { save: string; busy: boolean; onSave: () => void; onClose: () => void }) {
  const { fontScale, contentWidth } = useResponsive();
  const width = estimateTextWidth('Saving…', 16, fontScale, true) + 34;
  const side = shouldStack({ available: contentWidth - 40, gap: 12, itemWidths: [width, width] }) ? null : styles.half;
  return <View style={side ? styles.buttons : styles.stack}>
    <View style={side}><BulsaButton title={busy ? 'Saving…' : save} disabled={busy} onPress={onSave} /></View>
    <View style={side}><BulsaButton secondary title="Cancel" disabled={busy} sound="close" onPress={onClose} /></View>
  </View>;
}

/** Asked once for a starter chip, before its first save. */
export function QuickPricePopup({ chip, walletName, onSave, onClose }: { chip: QuickAddChip; walletName: string; onSave: (amountCentavos: number) => Promise<void>; onClose: () => void }) {
  const ui = useUI();
  const { symbolFor } = useCategoryIcons();
  const [amount, setAmount] = useState(() => amountInput(chip.amountCentavos));
  const { busy, error, setError, run } = useSaving();
  function save() {
    const centavos = parseAmountToCentavos(amount);
    if (!centavos) { feedback('error'); setError(NO_PRICE); return; }
    run(() => onSave(centavos));
  }
  return <CenteredPopup plain busy={busy} onClose={onClose}>
    <View style={styles.top}>
      <HueTile {...quickAddTile(chip.name, chip.category, symbolFor)} />
      <View style={styles.grow}>
        <Text accessibilityRole="header" style={ui.heading}>Set your {chip.name} price</Text>
        {!!walletName && <Text style={[ui.caption, styles.small]}>Paid from {walletName}</Text>}
      </View>
    </View>
    <AmountCard emphasis autoFocus label="Amount" value={amount} editable={!busy} issue={error} returnKeyType="done" onSubmitEditing={save}
      onChangeText={text => { setAmount(text); setError(''); }} />
    <Text style={[ui.caption, styles.small]}>Asked only once. Next time, one tap saves it.</Text>
    <Buttons save="Save" busy={busy} onSave={save} onClose={onClose} />
  </CenteredPopup>;
}

/** A new quick add, or a change to one. chip: null for a new one. */
export function QuickAddForm({ chip, chips, onSave, onClose }: { chip: QuickAddChip | null; chips: readonly QuickAddChip[]; onSave: (chip: QuickAddInput) => Promise<void>; onClose: () => void }) {
  const ui = useUI();
  const { colors: C } = useBulsaTheme();
  const { data: custom } = useSharedResource(choicesResource('expense'));
  const [id] = useState(() => chip?.id ?? newRecordId('chip'));
  const [name, setName] = useState(chip?.name ?? '');
  const [amount, setAmount] = useState(() => chip ? amountInput(chip.amountCentavos) : '');
  const [category, setCategory] = useState(chip && !chip.needsCategory ? chip.category : '');
  /** null: not adding a category now. */
  const [newCategory, setNewCategory] = useState<string | null>(null);
  const [issue, setIssue] = useState<'name' | 'amount' | 'category' | null>(null);
  const { busy, error, setError, run } = useSaving();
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
  function saveCategory() {
    const typed = newCategory?.trim() ?? '';
    run(async () => {
      await addChoice({ id: newRecordId('choice'), kind: 'expense', name: typed, icon: null });
      showSaved(choicesResource('expense'), await getChoices('expense'));
      setCategory(typed);
      setNewCategory(null);
      setIssue(null);
    });
  }
  const sections = [{ options: [...PRESET_CHOICES.expense.map(item => ({ id: item, name: item })), ...(custom ?? [])].map(item => ({ id: item.id, name: item.name })) }];
  const field = [styles.input, { color: C.text, borderColor: C.outline }];
  const lost = chip?.needsCategory && !category;
  return <CenteredPopup plain busy={busy} onClose={onClose} footer={<Buttons save={chip ? 'Save' : 'Add'} busy={busy} onSave={save} onClose={onClose} />}>
    <Text accessibilityRole="header" style={ui.heading}>{chip ? `Edit ${chip.name}` : 'New quick add'}</Text>
    <View>
      <Text style={[ui.caption, styles.small]}>Name</Text>
      <TextInput accessibilityLabel="Name" value={name} editable={!busy} maxLength={QUICK_ADD_NAME_MAX_LENGTH} returnKeyType="next" style={field}
        onChangeText={text => { typingSound(name, text); setName(text); clear(); }} />
      {issue === 'name' && <Text accessibilityLiveRegion="polite" style={[styles.small, { color: C.warning }]}>Enter a name.</Text>}
    </View>
    <AmountCard label="Amount" value={amount} editable={!busy} issue={issue === 'amount' ? NO_PRICE : ''} onChangeText={text => { setAmount(text); clear(); }} />
    <View style={styles.category}>
      <Text accessibilityLiveRegion="polite" style={[styles.small, { color: issue === 'category' || lost ? C.warning : C.muted }]}>
        {lost ? 'Its category was deleted. Choose a new one.' : issue === 'category' ? 'Choose a category.' : 'Category'}</Text>
      <ChoiceChipGroups label="Category" sections={sections} value={category} disabled={busy} onChange={value => { setCategory(value); clear(); }} />
      {newCategory === null ? <Chip kind="add" label="New category" disabled={busy} onPress={() => { setNewCategory(''); clear(); }} style={styles.add} />
        : <View style={styles.newCategory}>
          <TextInput accessibilityLabel="New category name" placeholder="New category" placeholderTextColor={C.muted} value={newCategory} editable={!busy} autoFocus maxLength={80} returnKeyType="done" onSubmitEditing={saveCategory}
            onChangeText={text => { typingSound(newCategory, text); setNewCategory(text); clear(); }} style={[field, styles.grow]} />
          <Chip kind="value" label="Add" accessibilityLabel="Add category" disabled={busy || !newCategory.trim()} onPress={saveCategory} style={styles.add} />
        </View>}
    </View>
    {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
  </CenteredPopup>;
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grow: { flex: 1, minWidth: 0 },
  small: { fontSize: 14, lineHeight: 20 },
  buttons: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
  stack: { gap: 8 },
  input: { minHeight: 48, paddingVertical: 8, paddingHorizontal: 0, borderBottomWidth: 1, fontSize: 16, fontWeight: '600' },
  category: { gap: 8 },
  add: { minHeight: 48 },
  newCategory: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
