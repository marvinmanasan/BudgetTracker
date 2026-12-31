import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { BulsaColors } from '../constants/bulsa';
import { SHAPE } from '../constants/shape';
import { useBulsaLook, useBulsaStyles } from '../hooks/use-bulsa-theme';
import { isEmoji, pickEmoji, savedIconSymbol } from '../lib/category-icons';
import type { ChoiceKind, CustomChoice } from '../lib/choices';
import { typingSound, withInteractionSound } from '../services/feedback';
import { BulsaButton } from './bulsa-button';
import { useUI } from './bulsa-form';
import { BulsaSymbol } from './bulsa-symbol';
import { CenteredPopup } from './centered-popup';

/** The name and emoji of a custom category or income source. choice: left out for a new one. The caller saves it. */
export function ChoiceEditor({ kind, choice, busy, disabled = false, error, onSave, onClose }: {
  kind: ChoiceKind; choice?: CustomChoice; busy: boolean; disabled?: boolean; error: string; onSave: (name: string, icon: string | null) => void; onClose: () => void;
}) {
  const ui = useUI(), styles = useBulsaStyles(createStyles), { colors: C } = useBulsaLook();
  const [draft, setDraft] = useState(choice?.name ?? '');
  const [icon, setIcon] = useState<string | null>(choice?.icon ?? null);
  const [notEmoji, setNotEmoji] = useState(false);
  const emojiInput = useRef<ComponentRef<typeof TextInput>>(null);
  const blocked = disabled || busy, expense = kind === 'expense', noun = expense ? 'category' : 'source';
  function typeEmoji(text: string) {
    const shown = isEmoji(icon) ? icon : null;
    const { emoji, rejected } = pickEmoji(text, shown);
    typingSound(shown ?? '', text);
    // An earlier ready-made icon is not in the box, so only a new emoji or Clear replaces it.
    if (emoji !== shown) setIcon(emoji);
    setNotEmoji(rejected && emoji === shown);
  }
  return <CenteredPopup plain onClose={onClose} busy={busy} footer={<>
    <BulsaButton title={busy ? 'Saving…' : choice ? 'Save Changes' : expense ? 'Add Category' : 'Add Source'} disabled={blocked} onPress={() => onSave(draft.trim(), icon)} />
    <BulsaButton secondary title="Cancel" disabled={blocked} onPress={onClose} />
  </>}>
    <Text accessibilityRole="header" style={ui.heading}>{choice ? `Edit ${noun}` : `New ${noun}`}</Text>
    <View style={styles.nameRow}>
      <Pressable accessibilityRole="button" accessibilityLabel="Choose an emoji" disabled={blocked} onPress={() => emojiInput.current?.focus()} style={styles.preview}>
        <BulsaSymbol name={savedIconSymbol(icon)} size={26} tintColor={C.accent} accessible={false} />
      </Pressable>
      <View style={[styles.block, styles.nameField]}>
        <Text style={ui.caption}>Name</Text>
        <TextInput accessibilityLabel="Name" value={draft} onChangeText={text => { typingSound(draft, text); setDraft(text); }} maxLength={80} editable={!blocked} autoCapitalize="none" autoCorrect={false}
          placeholderTextColor={C.muted} style={styles.nameInput} />
      </View>
    </View>
    <View style={styles.block}>
      <Text style={ui.caption}>Emoji</Text>
      <View style={styles.emojiRow}>
        <TextInput ref={emojiInput} accessibilityLabel="Emoji, optional" value={isEmoji(icon) ? icon : ''} onChangeText={typeEmoji} editable={!blocked}
          autoCapitalize="none" autoCorrect={false} placeholder="Tap to add" placeholderTextColor={C.muted} style={[styles.nameInput, styles.emojiInput]} />
        {icon !== null && <Pressable accessibilityRole="button" accessibilityLabel="Clear icon" disabled={blocked} hitSlop={2} onPress={withInteractionSound(() => { setIcon(null); setNotEmoji(false); })}
          style={({ pressed }) => [styles.link, (pressed || blocked) && styles.dim]}>
          <Text style={styles.linkText}>Clear</Text>
        </Pressable>}
      </View>
      {notEmoji ? <Text style={[ui.caption, styles.warning]} accessibilityLiveRegion="polite">Only an emoji works here. Tap the smiley key on your keyboard.</Text>
        : <Text style={ui.caption}>Optional. Tap the smiley key on your keyboard. Bulsa matches its color.</Text>}
    </View>
    {!!error && <Text style={ui.error} accessibilityLiveRegion="polite">{error}</Text>}
  </CenteredPopup>;
}

const createStyles = (C: BulsaColors) => StyleSheet.create({
  link: { minHeight: 48, minWidth: 48, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  linkText: { color: C.accent, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  warning: { color: C.warning },
  dim: { opacity: 0.6 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  preview: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  // The soft blocks of the other sheets. The line stays: it shows where to type.
  block: { backgroundColor: C.soft, borderRadius: SHAPE.card, paddingTop: 12, paddingBottom: 14, paddingHorizontal: 18 },
  nameField: { flex: 1, minWidth: 0 },
  nameInput: { borderBottomWidth: 1, borderBottomColor: C.outline, color: C.text, fontSize: 18, fontWeight: '500', minHeight: 48, paddingVertical: 6, paddingHorizontal: 0 },
  emojiRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  emojiInput: { flex: 1, minWidth: 0 },
});
