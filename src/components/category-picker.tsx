import { typingSound, withInteractionSound } from '../services/feedback';
import type { BulsaColors } from '../constants/bulsa';
import { useBulsaStyles, useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { PRESET_CHOICES, type ChoiceKind, type CustomChoice } from '../lib/choices';
import { CUSTOM_CATEGORY_ICONS, categorySymbol, TAG_SYMBOL } from '../lib/category-icons';
import { newRecordId } from '../lib/form-money';
import { estimateTextWidth } from '../lib/responsive';
import { addChoice, getChoices, removeChoice, renameChoice, setChoiceIcon } from '../storage/choices';
import { choicesResource } from '../hooks/use-choices';
import { refreshAllSharedData } from '../hooks/shared-store';
import { useUI } from './bulsa-form';
import { BulsaButton } from './bulsa-button';
import { BulsaSymbol } from './bulsa-symbol';
import { Chip, ChipGrid, IconTile } from './bulsa-ui';
import { CenteredPopup } from './centered-popup';
import { ConfirmPopup } from './confirm-popup';
import { ChoiceChipGroups } from './choice-chip-groups';

type Props = {
  kind: ChoiceKind; value: string; onChange: (value: string) => void; disabled: boolean; onBusyChange: (busy: boolean) => void; retainedValue?: string;
  /** Called with the custom choices (and their icons) whenever they are read or changed. */
  onChoicesChange?: (choices: CustomChoice[]) => void;
};

const longestIconLabel = CUSTOM_CATEGORY_ICONS.reduce((longest, icon) => icon.label.length > longest.length ? icon.label : longest, '');

export function CategoryPicker({ kind, value, onChange, disabled, onBusyChange, retainedValue, onChoicesChange }: Props) {
  const ui = useUI();
  const styles = useBulsaStyles(createStyles);
  const { colors: C } = useBulsaTheme();
  const { fontScale } = useResponsive();
  // Start from the shared copy (preloaded at app start) so the chips show at once.
  const [custom, setCustom] = useState<CustomChoice[]>(() => choicesResource(kind).get().data ?? []);
  const [loading, setLoading] = useState(() => choicesResource(kind).get().data === null);
  const [error, setError] = useState('');
  const [managing, setManaging] = useState(false);
  const [editor, setEditor] = useState<CustomChoice | 'new' | null>(null);
  const [draft, setDraft] = useState('');
  const [icon, setIcon] = useState<string | null>(null);
  const [labelWidth, setLabelWidth] = useState({ scale: 0, width: 0 });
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
    // Refresh quietly; the chips already show the shared copy.
    void resource.refresh().then(() => {
      const { data, error: readError } = resource.get();
      if (!mounted.current) return;
      if (data) { setCustom(data); notify.current?.(data); } else if (readError) setError(readError);
    }).finally(() => { if (mounted.current) setLoading(false); });
    return () => { mounted.current = false; };
  }, [kind]);

  async function run(work: () => Promise<void>) {
    if (pending.current || disabled) return;
    pending.current = true; setBusy(true); onBusyChange(true); setError('');
    try {
      await work();
      const choices = await getChoices(kind);
      // A rename or removal can change records and limits too: refresh every shared copy.
      void refreshAllSharedData();
      if (mounted.current) { setCustom(choices); notify.current?.(choices); }
    } catch (cause) {
      if (mounted.current) setError(cause instanceof Error ? cause.message : 'Could not save your choices. Try again.');
    } finally {
      pending.current = false;
      if (mounted.current) { setBusy(false); onBusyChange(false); }
    }
  }

  function edit(choice: CustomChoice | 'new') {
    setEditor(choice); setDraft(choice === 'new' ? '' : choice.name); setIcon(choice === 'new' ? null : choice.icon ?? null); setError('');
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
      accessibilityState={{ disabled: blocked, expanded: managing }} disabled={blocked} onPress={withInteractionSound(() => { setManaging(!managing); setEditor(null); }, 'toggle')}
      style={({ pressed }) => [styles.link, (pressed || blocked) && styles.dim]}>
      <Text style={styles.linkText}>{managing ? 'Done' : 'Edit'}</Text>
    </Pressable>}
  </View>;
  // Icon chips: the most columns (up to 5) where the longest icon name fits on one line.
  const iconWord = labelWidth.scale === fontScale ? labelWidth.width : estimateTextWidth(longestIconLabel, 11, fontScale);
  const previewSymbol = CUSTOM_CATEGORY_ICONS.find(item => item.id === icon)?.symbol ?? TAG_SYMBOL;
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
      <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${choice.name}`} disabled={blocked} onPress={withInteractionSound(() => edit(choice))} style={({ pressed }) => [styles.link, (pressed || blocked) && styles.dim]}>
        <Text style={styles.linkText}>Edit</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${choice.name}`} disabled={blocked} onPress={withInteractionSound(() => confirmRemove(choice), 'open')} style={({ pressed }) => [styles.link, (pressed || blocked) && styles.dim]}>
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
        <View style={styles.preview}><BulsaSymbol name={previewSymbol} size={26} tintColor={C.accent} accessible={false} /></View>
        <View style={styles.nameField}>
          <Text style={ui.caption}>Name</Text>
          <TextInput accessibilityLabel="Name" value={draft} onChangeText={text => { typingSound(draft, text); setDraft(text); }} maxLength={80} editable={!disabled && !busy} autoCapitalize="none" autoCorrect={false}
            placeholderTextColor={C.muted} style={styles.nameInput} />
        </View>
      </View>
      <View style={styles.iconSection}>
        <Text style={ui.caption}>Icon</Text>
        <Text key={fontScale} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" numberOfLines={1}
          style={[styles.iconLabel, styles.selectedIconLabel, styles.measure]} onLayout={({ nativeEvent }) => {
            const width = Math.ceil(nativeEvent.layout.width);
            setLabelWidth(previous => previous.scale === fontScale && previous.width === width ? previous : { scale: fontScale, width });
          }}>{longestIconLabel}</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel="Icon">
          {/* ChipGrid grows minItemWidth with the font setting; the label width already includes it. */}
          <ChipGrid max={5} gap={6} minItemWidth={(iconWord + 10) / Math.max(1, fontScale)}>
            {CUSTOM_CATEGORY_ICONS.map(item => {
              const on = icon === item.id;
              return <Pressable key={item.id} accessibilityRole="radio" accessibilityLabel={item.label} accessibilityState={{ checked: on, disabled: disabled || busy }} disabled={disabled || busy}
                onPress={withInteractionSound(() => setIcon(on ? null : item.id), 'selection')} style={({ pressed }) => [styles.iconChip, on && styles.iconChipOn, pressed && styles.dim]}>
                <BulsaSymbol name={item.symbol} size={20} tintColor={C.accent} accessible={false} />
                <Text numberOfLines={1} style={[styles.iconLabel, on && styles.selectedIconLabel]}>{item.label}</Text>
              </Pressable>;
            })}
          </ChipGrid>
        </View>
        <Text style={ui.caption}>Optional. Tag icon if none.</Text>
      </View>
      {!!error && <Text style={ui.error} accessibilityLiveRegion="polite">{error}</Text>}
    </CenteredPopup>}
    {removing && <ConfirmPopup title={`Remove ${removing.name}?`} message="Old transactions will keep their original category names."
      confirmLabel="Remove Choice" keepLabel="Keep Choice" onConfirm={() => remove(removing)} onKeep={() => setRemoving(null)} />}
  </View>;
}

const createStyles = (C: BulsaColors) => StyleSheet.create({
  card: { backgroundColor: C.surface, borderRadius: 20, borderWidth: 1, borderColor: C.track, padding: 16, gap: 10 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  divider: { flex: 1, height: 1, backgroundColor: C.track },
  link: { minHeight: 44, minWidth: 44, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  linkText: { color: C.accent, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  remove: { color: C.warning },
  dim: { opacity: 0.6 },
  manageRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, minHeight: 56, paddingVertical: 6, borderTopWidth: 1, borderColor: C.track },
  manageName: { flex: 1, minWidth: 96 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  preview: { width: 52, height: 52, borderRadius: 14, backgroundColor: C.selected, borderWidth: 2, borderColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  nameField: { flex: 1, minWidth: 0, gap: 4 },
  nameInput: { borderBottomWidth: 1, borderBottomColor: C.track, color: C.text, fontSize: 18, fontWeight: '500', minHeight: 44, paddingVertical: 6, paddingHorizontal: 0 },
  iconSection: { gap: 8 },
  measure: { position: 'absolute', opacity: 0, left: 0, top: 0 },
  iconChip: { minHeight: 58, paddingVertical: 6, paddingHorizontal: 3, borderRadius: 14, borderWidth: 1, borderColor: C.track, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center', gap: 3 },
  // 1px less padding with the 2px border so selecting never changes the chip's size.
  iconChipOn: { borderWidth: 2, borderColor: C.accent, backgroundColor: C.selected, paddingVertical: 5, paddingHorizontal: 2 },
  iconLabel: { color: C.text, fontSize: 11, lineHeight: 14, fontWeight: '500' },
  selectedIconLabel: { fontWeight: '600' },
});
