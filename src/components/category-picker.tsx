import { typingSound, withInteractionSound } from '../services/feedback';
import type { BulsaColors } from '../constants/bulsa';
import { buttonShadow, cardShadow } from '../constants/raised';
import { useBulsaStyles, useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { PRESET_CHOICES, type ChoiceKind, type CustomChoice } from '../lib/choices';
import { categorySymbol, isEmoji, pickEmoji, savedIconSymbol } from '../lib/category-icons';
import { newRecordId } from '../lib/form-money';
import { addChoice, getChoices, removeChoice, renameChoice, setChoiceIcon } from '../storage/choices';
import { choicesResource } from '../hooks/use-choices';
import { refreshAllSharedData } from '../hooks/shared-store';
import { useUI } from './bulsa-form';
import { BulsaButton } from './bulsa-button';
import { BulsaSymbol } from './bulsa-symbol';
import { Chip, IconTile } from './bulsa-ui';
import { CenteredPopup } from './centered-popup';
import { ConfirmPopup } from './confirm-popup';
import { ChoiceChipGroups } from './choice-chip-groups';

type Props = {
  kind: ChoiceKind; value: string; onChange: (value: string) => void; disabled: boolean; onBusyChange: (busy: boolean) => void; retainedValue?: string;
  /** Called with the custom choices (and their icons) whenever they are read or changed. */
  onChoicesChange?: (choices: CustomChoice[]) => void;
};

// Outside the component: React Compiler skips a component with this error handling in it, and then
// every key typed in the name box redraws every category chip.
async function changeAndRead(work: () => Promise<void>, kind: ChoiceKind): Promise<{ choices: CustomChoice[] | null; error: string }> {
  try { await work(); return { choices: await getChoices(kind), error: '' }; }
  catch (cause) { return { choices: null, error: cause instanceof Error ? cause.message : 'Could not save your choices. Try again.' }; }
}

export function CategoryPicker({ kind, value, onChange, disabled, onBusyChange, retainedValue, onChoicesChange }: Props) {
  const ui = useUI();
  const styles = useBulsaStyles(createStyles);
  const { colors: C } = useBulsaTheme();
  // Start from the shared copy (preloaded at app start) so the chips show at once.
  const [custom, setCustom] = useState<CustomChoice[]>(() => choicesResource(kind).get().data ?? []);
  const [loading, setLoading] = useState(() => choicesResource(kind).get().data === null);
  const [error, setError] = useState('');
  const [managing, setManaging] = useState(false);
  const [editor, setEditor] = useState<CustomChoice | 'new' | null>(null);
  const [draft, setDraft] = useState('');
  const [icon, setIcon] = useState<string | null>(null);
  const [notEmoji, setNotEmoji] = useState(false);
  const emojiInput = useRef<ComponentRef<typeof TextInput>>(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<CustomChoice | null>(null);
  const pending = useRef(false);
  const mounted = useRef(false);
  const notify = useRef(onChoicesChange);
  useEffect(() => { notify.current = onChoicesChange; });

  useEffect(() => {
    mounted.current = true;
    const resource = choicesResource(kind);
    const cached = resource.get().data;
    // The chips already start from this copy (initial state); just tell the form about it.
    if (cached) notify.current?.(cached);
    // Read again only if the records changed since this copy was read.
    void resource.refreshIfStale().then(() => {
      const { data, error: readError } = resource.get();
      if (!mounted.current) return;
      if (data) { setCustom(data); notify.current?.(data); } else if (readError) setError(readError);
    }).finally(() => { if (mounted.current) setLoading(false); });
    return () => { mounted.current = false; };
  }, [kind]);

  async function run(work: () => Promise<void>) {
    if (pending.current || disabled) return;
    pending.current = true; setBusy(true); onBusyChange(true); setError('');
    const { choices, error: failure } = await changeAndRead(work, kind);
    // A rename or removal can change records and limits too: refresh every shared copy.
    if (choices) void refreshAllSharedData();
    if (mounted.current) {
      if (choices) { setCustom(choices); notify.current?.(choices); } else setError(failure);
    }
    pending.current = false;
    if (mounted.current) { setBusy(false); onBusyChange(false); }
  }

  function edit(choice: CustomChoice | 'new') {
    setEditor(choice); setDraft(choice === 'new' ? '' : choice.name); setIcon(choice === 'new' ? null : choice.icon ?? null); setNotEmoji(false); setError('');
  }
  function typeEmoji(text: string) {
    const shown = isEmoji(icon) ? icon : null;
    const { emoji, rejected } = pickEmoji(text, shown);
    typingSound(shown ?? '', text);
    // An earlier ready-made icon is not in the box, so only a new emoji or Clear replaces it.
    if (emoji !== shown) setIcon(emoji);
    setNotEmoji(rejected && emoji === shown);
  }
  async function save() {
    if (!editor) return;
    const current = editor;
    const chosen = icon;
    const name = draft.trim();
    await run(async () => {
      if (current === 'new') {
        await addChoice({ id: newRecordId('choice'), kind, name, icon: chosen });
        onChange(name);
      } else {
        if (name !== current.name) await renameChoice(current.id, kind, name);
        if (chosen !== (current.icon ?? null)) await setChoiceIcon(current.id, kind, chosen);
        if (value === current.name) onChange(name);
      }
      setEditor(null);
    });
  }
  // Same confirmation style as the rest of the app (ConfirmPopup), rendered below.
  function confirmRemove(choice: CustomChoice) { setRemoving(choice); }
  function remove(choice: CustomChoice) {
    setRemoving(null);
    void run(async () => {
      await removeChoice(choice.id, kind);
      if (value === choice.name) onChange(PRESET_CHOICES[kind][0]);
      if (editor !== 'new' && editor?.id === choice.id) setEditor(null);
    });
  }
  const blocked = disabled || busy || loading;
  const expense = kind === 'expense';
  const icons = new Map(custom.map(choice => [choice.name.trim().toLowerCase(), choice.icon ?? null]));
  const presets = PRESET_CHOICES[kind].map(name => ({ id: 'preset-' + name, name, icon: categorySymbol(name) }));
  const customOptions = custom.map(choice => ({ id: choice.id, name: choice.name, icon: categorySymbol(choice.name, icons) }));
  const retained = retainedValue && !presets.some(choice => choice.name === retainedValue) && !custom.some(choice => choice.name === retainedValue)
    ? [{ id: 'retained-original', name: retainedValue }]
    : [];
  const actions = <View style={styles.actions}>
    <View style={styles.divider} />
    <Chip kind="add" label="New" accessibilityLabel={expense ? 'New category' : 'New income source'} disabled={blocked} onPress={() => edit('new')} />
    {custom.length > 0 && <Pressable accessibilityRole="button" accessibilityLabel={managing ? 'Done editing' : expense ? 'Edit your categories' : 'Edit your income sources'}
      accessibilityState={{ disabled: blocked, expanded: managing }} disabled={blocked} hitSlop={2} onPress={withInteractionSound(() => { setManaging(!managing); setEditor(null); }, 'toggle')}
      style={({ pressed }) => [styles.link, (pressed || blocked) && styles.dim]}>
      <Text style={styles.linkText}>{managing ? 'Done' : 'Edit'}</Text>
    </Pressable>}
  </View>;
  const noun = expense ? 'category' : 'source';
  return <View style={styles.card}>
    <Text accessibilityRole="header" style={ui.heading}>{expense ? 'Category' : 'Source'}</Text>
    <ChoiceChipGroups label={expense ? 'Expense Categories' : 'Income Sources'} value={value} disabled={blocked} onChange={onChange} sections={[
      { options: presets },
      { header: actions, options: customOptions },
      { title: 'Previously Used', options: retained },
    ]} />
    {loading && <Text style={ui.caption}>Reading your choices…</Text>}
    {managing && custom.map(choice => <View key={choice.id} style={styles.manageRow}>
      <IconTile icon={categorySymbol(choice.name, icons)} />
      <Text style={[ui.body, styles.manageName]}>{choice.name}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${choice.name}`} disabled={blocked} hitSlop={2} onPress={withInteractionSound(() => edit(choice))} style={({ pressed }) => [styles.link, (pressed || blocked) && styles.dim]}>
        <Text style={styles.linkText}>Edit</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${choice.name}`} disabled={blocked} hitSlop={2} onPress={withInteractionSound(() => confirmRemove(choice), 'open')} style={({ pressed }) => [styles.link, (pressed || blocked) && styles.dim]}>
        <Text style={[styles.linkText, styles.remove]}>Remove</Text>
      </Pressable>
    </View>)}
    {!!error && !editor && <><Text style={ui.error} accessibilityLiveRegion="polite">{error}</Text><BulsaButton secondary title="Try Again" disabled={disabled || busy} onPress={() => void run(async () => {})} /></>}
    {editor && <CenteredPopup plain onClose={() => setEditor(null)} busy={busy} footer={<>
      <BulsaButton title={busy ? 'Saving…' : editor === 'new' ? (expense ? 'Add Category' : 'Add Source') : 'Save Changes'} disabled={disabled || busy} onPress={() => void save()} />
      <BulsaButton secondary title="Cancel" disabled={disabled || busy} onPress={() => setEditor(null)} />
    </>}>
      <Text accessibilityRole="header" style={ui.heading}>{editor === 'new' ? `New ${noun}` : `Edit ${noun}`}</Text>
      <View style={styles.nameRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="Choose an emoji" disabled={disabled || busy} onPress={() => emojiInput.current?.focus()} style={styles.preview}>
          <BulsaSymbol name={savedIconSymbol(icon)} size={26} tintColor={C.accent} accessible={false} />
        </Pressable>
        <View style={styles.nameField}>
          <Text style={ui.caption}>Name</Text>
          <TextInput accessibilityLabel="Name" value={draft} onChangeText={text => { typingSound(draft, text); setDraft(text); }} maxLength={80} editable={!disabled && !busy} autoCapitalize="none" autoCorrect={false}
            placeholderTextColor={C.muted} style={styles.nameInput} />
        </View>
      </View>
      <View>
        <Text style={ui.caption}>Emoji</Text>
        <View style={styles.emojiRow}>
          <TextInput ref={emojiInput} accessibilityLabel="Emoji, optional" value={isEmoji(icon) ? icon : ''} onChangeText={typeEmoji} editable={!disabled && !busy}
            autoCapitalize="none" autoCorrect={false} placeholder="Tap to add" placeholderTextColor={C.muted} style={[styles.nameInput, styles.emojiInput]} />
          {icon !== null && <Pressable accessibilityRole="button" accessibilityLabel="Clear icon" disabled={disabled || busy} hitSlop={2} onPress={withInteractionSound(() => { setIcon(null); setNotEmoji(false); })}
            style={({ pressed }) => [styles.link, (pressed || disabled || busy) && styles.dim]}>
            <Text style={styles.linkText}>Clear</Text>
          </Pressable>}
        </View>
        {notEmoji ? <Text style={[ui.caption, styles.remove]} accessibilityLiveRegion="polite">Only an emoji works here. Tap the smiley key on your keyboard.</Text>
          : <Text style={ui.caption}>Optional. Tap the smiley key on your keyboard. Bulsa matches its color.</Text>}
      </View>
      {!!error && <Text style={ui.error} accessibilityLiveRegion="polite">{error}</Text>}
    </CenteredPopup>}
    {removing && <ConfirmPopup title={`Remove ${removing.name}?`} message="Old transactions will keep their original category names."
      confirmLabel="Remove Choice" keepLabel="Keep Choice" onConfirm={() => remove(removing)} onKeep={() => setRemoving(null)} />}
  </View>;
}

const createStyles = (C: BulsaColors) => StyleSheet.create({
  card: { backgroundColor: C.surface, borderRadius: 20, boxShadow: cardShadow(C), padding: 16, gap: 16 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  divider: { flex: 1, height: 1, backgroundColor: C.track },
  link: { minHeight: 44, minWidth: 44, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  linkText: { color: C.accent, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  remove: { color: C.warning },
  dim: { opacity: 0.6 },
  manageRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', gap: 8, minHeight: 56, paddingVertical: 6, borderTopWidth: 1, borderColor: C.track },
  manageName: { flex: 1, minWidth: 96 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  preview: { width: 52, height: 52, borderRadius: 16, backgroundColor: C.button, boxShadow: buttonShadow(C), alignItems: 'center', justifyContent: 'center' },
  nameField: { flex: 1, minWidth: 0, gap: 4 },
  nameInput: { borderBottomWidth: 1, borderBottomColor: C.outline, color: C.text, fontSize: 18, fontWeight: '500', minHeight: 44, paddingVertical: 6, paddingHorizontal: 0 },
  emojiRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  emojiInput: { flex: 1, minWidth: 0 },
});
