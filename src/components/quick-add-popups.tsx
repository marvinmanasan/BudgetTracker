import { memo, useCallback, useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { POPUP_SHADOW, ring } from '../constants/raised';
import { displayText, headingText } from '../constants/type';
import { useSharedResource } from '../hooks/shared-data';
import { refreshAllSharedData } from '../hooks/shared-store';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useCategoryIcons } from '../hooks/use-category-icons';
import { choicesResource } from '../hooks/use-choices';
import { useResponsive } from '../hooks/use-responsive';
import { PRESET_CHOICES } from '../lib/choices';
import { newRecordId } from '../lib/form-money';
import { parseAmountToCentavos } from '../lib/money';
import { QUICK_ADD_NAME_MAX_LENGTH, validateQuickAdd } from '../lib/quick-adds';
import { columnWidth, estimateTextWidth, fitColumns, longestWord, shouldStack } from '../lib/responsive';
import { feedback, interactionSound, typingSound } from '../services/feedback';
import { addChoice } from '../storage/choices';
import type { QuickAddChip, QuickAddInput } from '../storage/quick-adds';
import { BulsaButton } from './bulsa-button';
import { BulsaSymbol } from './bulsa-symbol';
import { Chip, chipColors, Icons } from './bulsa-ui';
import { ChoiceEditor } from './choice-editor';
import { SelectionFade } from './motion-views';
import { HueTile, Press, quickAddTile } from './overview-parts';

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

const POPUP_WIDTH = 520;
/** Room inside the window. */
function useRoom() { const { width } = useResponsive(); return Math.min(width - 48, POPUP_WIDTH) - 40; }
/** A small window over the screen, as wide as the cards under it. */
function QuickPopup({ busy, onClose, children }: { busy: boolean; onClose: () => void; children: ReactNode }) {
  const { colors: C } = useBulsaLook();
  const still = useReducedMotion();
  return <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType={still ? 'none' : 'fade'} presentationStyle="overFullScreen" onRequestClose={() => { if (!busy) { interactionSound('close'); onClose(); } }}>
    <SafeAreaView style={styles.behind}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.middle}>
        <View accessibilityViewIsModal style={[styles.popup, { backgroundColor: C.surface, boxShadow: `${ring(C)}, ${POPUP_SHADOW}` }]}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.inside}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  </Modal>;
}

/** The big amount, whose label turns into what is wrong with it. */
function AmountField({ value, bad, editable, autoFocus, onChange, onSubmit }: { value: string; bad: boolean; editable: boolean; autoFocus?: boolean; onChange: (text: string) => void; onSubmit: () => void }) {
  const { colors: C } = useBulsaLook();
  const field = useRef<React.ComponentRef<typeof TextInput>>(null);
  return <Pressable accessible={false} onPress={() => field.current?.focus()} style={[styles.amount, { backgroundColor: C.surface, borderColor: bad ? C.warning : C.accent }]}>
    <Text accessibilityLiveRegion="polite" style={[styles.small, { color: bad ? C.warning : C.muted }]}>{bad ? NO_PRICE : 'Amount'}</Text>
    <View style={styles.amountLine}>
      <Text accessible={false} style={[displayText(C, 36, 40), { color: C.progress }]}>₱</Text>
      <TextInput ref={field} accessibilityLabel="Amount" value={value} editable={editable} autoFocus={autoFocus} keyboardType="decimal-pad" returnKeyType="done" selectionColor={C.accent} onSubmitEditing={onSubmit}
        onChangeText={text => { typingSound(value, text); onChange(text); }} style={[styles.amountInput, displayText(C, 36), { color: C.text }]} />
    </View>
  </Pressable>;
}

/** Save and Cancel beside each other, or one above the other with large text. */
function Buttons({ save, busy, onSave, onClose }: { save: string; busy: boolean; onSave: () => void; onClose: () => void }) {
  const { fontScale } = useResponsive(), room = useRoom();
  const width = estimateTextWidth('Saving…', 16, fontScale, true) + 34;
  const side = shouldStack({ available: room, gap: 12, itemWidths: [width, width] }) ? null : styles.half;
  return <View style={side ? styles.buttons : styles.stack}>
    <View style={side}><BulsaButton title={busy ? 'Saving…' : save} disabled={busy} onPress={onSave} /></View>
    <View style={side}><BulsaButton secondary title="Cancel" disabled={busy} sound="close" onPress={onClose} /></View>
  </View>;
}

/** Asked once for a starter chip, before its first save. */
export function QuickPricePopup({ chip, walletName, onSave, onClose }: { chip: QuickAddChip; walletName: string; onSave: (amountCentavos: number) => Promise<void>; onClose: () => void }) {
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
  return <QuickPopup busy={busy} onClose={onClose}>
    <View style={styles.top}>
      <HueTile {...quickAddTile(chip.name, chip.category, symbolFor)} />
      <View style={styles.grow}>
        <Text accessibilityRole="header" style={[styles.heading, headingText(C, fontScale), { color: C.text }]}>Set your {chip.name} price</Text>
        {!!walletName && <Text style={[styles.small, { color: C.muted }]}>Paid from {walletName}</Text>}
      </View>
    </View>
    <AmountField autoFocus value={amount} editable={!busy} bad={bad} onSubmit={save} onChange={text => { setAmount(text); setBad(false); setError(''); }} />
    <Text style={[styles.small, { color: C.muted }]}>Asked only once. Next time, one tap saves it.</Text>
    {!!error && <Text accessibilityLiveRegion="polite" style={[styles.small, { color: C.warning }]}>{error}</Text>}
    <Buttons save="Save" busy={busy} onSave={save} onClose={onClose} />
  </QuickPopup>;
}

/** A new quick add, or a change to one. chip: null for a new one. */
export function QuickAddForm({ chip, chips, onSave, onClose }: { chip: QuickAddChip | null; chips: readonly QuickAddChip[]; onSave: (chip: QuickAddInput) => Promise<void>; onClose: () => void }) {
  const { colors: C } = useBulsaLook(), { fontScale } = useResponsive();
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
  return <QuickPopup busy={busy} onClose={onClose}>
    <Text accessibilityRole="header" style={[styles.heading, headingText(C, fontScale), { color: C.text }]}>{chip ? `Edit ${chip.name}` : 'New quick add'}</Text>
    <View>
      <Text accessibilityLiveRegion="polite" style={[styles.small, { color: issue === 'name' ? C.warning : C.muted }]}>{issue === 'name' ? 'Enter a name.' : 'Name'}</Text>
      <TextInput accessibilityLabel="Name" value={name} editable={!busy} maxLength={QUICK_ADD_NAME_MAX_LENGTH} returnKeyType="next" autoFocus={!chip} style={[styles.input, { color: C.text, borderColor: C.outline }]}
        onChangeText={text => { typingSound(name, text); setName(text); clear(); }} />
    </View>
    <AmountField value={amount} editable={!busy} bad={issue === 'amount'} onSubmit={save} onChange={text => { setAmount(text); clear(); }} />
    <View style={styles.category}>
      <Text accessibilityLiveRegion="polite" style={[styles.small, { color: issue === 'category' || lost ? C.warning : C.muted }]}>
        {lost ? 'Its category was deleted. Choose a new one.' : issue === 'category' ? 'Choose a category.' : 'Category'}</Text>
      <Categories names={names} value={category} disabled={busy} onChange={pick} />
      <View style={styles.more}>
        <View style={[styles.line, { backgroundColor: C.track }]} />
        <Chip kind="add" label="New" accessibilityLabel="New category" disabled={busy} onPress={() => { made.setError(''); setMaking(true); }} />
      </View>
    </View>
    {!!error && <Text accessibilityLiveRegion="polite" style={[styles.small, { color: C.warning }]}>{error}</Text>}
    <Buttons save={chip ? 'Save' : 'Add'} busy={busy} onSave={save} onClose={onClose} />
    {making && <ChoiceEditor kind="expense" busy={made.busy} error={made.error} onSave={make} onClose={() => setMaking(false)} />}
  </QuickPopup>;
}

const GAP = 8;
/** The categories in up to three columns; fewer when large text needs the room for a whole word. */
function Categories({ names, value, disabled, onChange }: { names: string[]; value: string; disabled: boolean; onChange: (name: string) => void }) {
  const { fontScale } = useResponsive(), available = useRoom();
  const columns = fitColumns({ available, gap: GAP, minItemWidth: estimateTextWidth(longestWord(names), 16, fontScale, true) + 4, max: 3 });
  const width = columnWidth(available, GAP, columns);
  return <View accessibilityRole="radiogroup" accessibilityLabel="Category" style={styles.categories}>
    {names.map(name => <CategoryChoice key={name} name={name} width={width} selected={name === value} disabled={disabled} onChange={onChange} />)}
  </View>;
}

const CategoryChoice = memo(function CategoryChoice({ name, width, selected, disabled, onChange }: { name: string; width: number; selected: boolean; disabled: boolean; onChange: (name: string) => void }) {
  const { colors: C, dark } = useBulsaLook();
  const icon = useCategoryIcons().symbolFor(name);
  const { ink } = chipColors(C, dark, icon.hue), chosen = chipColors(C, dark, C.oneChoice ? undefined : icon.hue);
  return <Press accessibilityRole="radio" accessibilityLabel={name} accessibilityState={{ checked: selected, disabled }} disabled={disabled} onPress={() => { onChange(name); interactionSound('tap'); }}
    style={[styles.choice, { width, backgroundColor: C.surface, boxShadow: `inset 0px 0px 0px 1px ${C.track}` }]}>
    <SelectionFade visible={selected} style={[styles.chosen, { backgroundColor: chosen.tint, boxShadow: `inset 0px 0px 0px 2px ${chosen.ink}` }]}>
      <BulsaSymbol name={Icons.check} size={16} tintColor={chosen.ink} accessible={false} style={styles.check} />
    </SelectionFade>
    <BulsaSymbol filled name={icon} size={24} tintColor={ink} accessible={false} />
    <Text style={[styles.choiceName, { color: C.text }]}>{name}</Text>
  </Press>;
});

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grow: { flex: 1, minWidth: 0 },
  small: { fontSize: 14, lineHeight: 20 },
  buttons: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
  stack: { gap: 8 },
  input: { minHeight: 48, paddingVertical: 8, paddingHorizontal: 0, borderBottomWidth: 1, fontSize: 16, fontWeight: '600' },
  category: { gap: 8 },
  more: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  line: { flex: 1, height: 1 },
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  choice: { minHeight: 64, paddingHorizontal: 2, paddingVertical: 4, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 4 },
  choiceName: { fontSize: 16, lineHeight: 24, fontWeight: '500', textAlign: 'center' },
  chosen: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: 16 },
  check: { position: 'absolute', right: 8, top: 8 },
  behind: { flex: 1, backgroundColor: 'rgba(0,0,0,0.48)' },
  middle: { flex: 1, padding: 24, alignItems: 'center', justifyContent: 'center' },
  popup: { width: '100%', maxWidth: POPUP_WIDTH, flexShrink: 1, borderRadius: 24 },
  inside: { padding: 20, gap: 16 },
  heading: { flexShrink: 1 },
  amount: { borderWidth: 2, borderRadius: 20, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 10, gap: 4 },
  amountLine: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8 },
  amountInput: { flex: 1, minWidth: 0, minHeight: 48, padding: 0 },
});
