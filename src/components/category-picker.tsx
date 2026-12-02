import type { BulsaColors } from '../constants/bulsa';
import { useBulsaStyles } from '../hooks/use-bulsa-theme';
import { useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { PRESET_CHOICES, type ChoiceKind, type CustomChoice } from '../lib/choices';
import { newRecordId } from '../lib/form-money';
import { addChoice, getChoices, removeChoice, renameChoice } from '../storage/choices';
import { Field, useUI } from './bulsa-form';
import { BulsaButton } from './bulsa-button';
import { ChoiceChipGroups } from './choice-chip-groups';

type Props = { kind: ChoiceKind; value: string; onChange: (value: string) => void; disabled: boolean; onBusyChange: (busy: boolean) => void; retainedValue?: string };

export function CategoryPicker({ kind, value, onChange, disabled, onBusyChange, retainedValue }: Props) {
  const ui = useUI();
  const styles = useBulsaStyles(createStyles);
  const [custom, setCustom] = useState<CustomChoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [managing, setManaging] = useState(false);
  const [editor, setEditor] = useState<CustomChoice | 'new' | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    void getChoices(kind)
      .then(choices => { if (mounted.current) setCustom(choices); })
      .catch(cause => { if (mounted.current) setError(cause instanceof Error ? cause.message : 'Could not read your choices.'); })
      .finally(() => { if (mounted.current) setLoading(false); });
    return () => { mounted.current = false; };
  }, [kind]);

  async function run(work: () => Promise<void>) {
    if (pending.current || disabled) return;
    pending.current = true; setBusy(true); onBusyChange(true); setError('');
    try {
      await work();
      const choices = await getChoices(kind);
      if (mounted.current) setCustom(choices);
    } catch (cause) {
      if (mounted.current) setError(cause instanceof Error ? cause.message : 'Could not save your choices. Try again.');
    } finally {
      pending.current = false;
      if (mounted.current) { setBusy(false); onBusyChange(false); }
    }
  }

  function edit(choice: CustomChoice | 'new') {
    setEditor(choice); setDraft(choice === 'new' ? '' : choice.name); setError('');
  }
  async function save() {
    if (!editor) return;
    const current = editor;
    await run(async () => {
      if (current === 'new') {
        await addChoice({ id: newRecordId('choice'), kind, name: draft });
        onChange(draft);
      } else {
        await renameChoice(current.id, kind, draft);
        if (value === current.name) onChange(draft);
      }
      setEditor(null);
    });
  }
  function confirmRemove(choice: CustomChoice) {
    Alert.alert('Remove this choice?', 'Old transactions will keep their original category names.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => void run(async () => {
        await removeChoice(choice.id, kind);
        if (value === choice.name) onChange(PRESET_CHOICES[kind][0]);
        if (editor !== 'new' && editor?.id === choice.id) setEditor(null);
      }) },
    ]);
  }
  const blocked = disabled || busy || loading;
  const presets = PRESET_CHOICES[kind].map(name => ({ id: 'preset-' + name, name }));
  const retained = retainedValue && !presets.some(choice => choice.name === retainedValue) && !custom.some(choice => choice.name === retainedValue)
    ? [{ id: 'retained-original', name: retainedValue }]
    : [];
  const noun = kind === 'expense' ? 'Categories' : 'Income Sources';
  return <View style={ui.card}>
    <Text style={ui.heading}>{kind === 'expense' ? 'Category' : 'Income Source'}</Text>
    <ChoiceChipGroups label={kind === 'expense' ? 'Expense Categories' : 'Income Sources'} value={value} disabled={blocked} onChange={onChange} sections={[
      { options: presets },
      { title: kind === 'expense' ? 'Your Custom Categories' : 'Your Custom Income Sources', options: custom },
      { title: 'Previously Used', options: retained },
    ]} />
    {loading && <Text style={ui.caption}>Reading your choices…</Text>}
    <View style={ui.row}>
      <BulsaButton secondary title={kind === 'expense' ? 'Add Category' : 'Add Income Source'} disabled={blocked} onPress={() => edit('new')} />
      {custom.length > 0 && <BulsaButton secondary title={managing ? 'Done Managing' : `Manage ${noun}`} disabled={blocked} onPress={() => { setManaging(!managing); setEditor(null); }} />}
    </View>
    {managing && custom.map(choice => <View key={choice.id} style={styles.customRow}>
      <Text style={[ui.body, styles.customName]}>{choice.name}</Text>
      <View style={ui.row}><BulsaButton secondary title="Rename" disabled={blocked} onPress={() => edit(choice)} /><BulsaButton secondary title="Remove" disabled={blocked} onPress={() => confirmRemove(choice)} /></View>
    </View>)}
    {editor && <View style={styles.editor}>
      <Field label={editor === 'new' ? 'Custom Name' : 'Rename Choice'} value={draft} onChangeText={setDraft} maxLength={80} editable={!disabled && !busy} autoCapitalize="none" autoCorrect={false} />
      <View style={ui.row}><BulsaButton title={busy ? 'Saving…' : 'Save Choice'} disabled={disabled || busy} onPress={() => void save()} /><BulsaButton secondary title="Cancel" disabled={disabled || busy} onPress={() => setEditor(null)} /></View>
      <Text style={ui.caption}>Changing a choice does not change old transactions.</Text>
    </View>}
    {!!error && <><Text style={ui.error} accessibilityLiveRegion="polite">{error}</Text><BulsaButton secondary title="Try Again" disabled={disabled || busy} onPress={() => void run(async () => {})} /></>}
  </View>;
}

const createStyles = (C: BulsaColors) => StyleSheet.create({
  customRow: { gap: 8, paddingVertical: 12, borderTopWidth: 1, borderColor: C.track },
  customName: { flexShrink: 1 },
  editor: { gap: 12, paddingTop: 12, borderTopWidth: 1, borderColor: C.track },
});
