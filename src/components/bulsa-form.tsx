import { useCanGoBack, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View, type TextInputProps } from 'react-native';
import type { BulsaColors } from '../constants/bulsa';
import { buttonShadow, cardShadow } from '../constants/raised';
import { CARD_PADDING, SHAPE } from '../constants/shape';
import { displayText, headingText, liftHeading } from '../constants/type';
import { useBulsaLook, useBulsaStyles } from '../hooks/use-bulsa-theme';
import { interactionSound, typingSound, withInteractionSound } from '../services/feedback';
import { BulsaButton } from './bulsa-button';
import { BulsaSymbol } from './bulsa-symbol';

const BACK = { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' } as const;

export function Field({ label, inputRef, issue, grouped, action, ...props }: TextInputProps & {
  label: string; inputRef?: React.Ref<React.ComponentRef<typeof TextInput>>; issue?: string;
  grouped?: boolean; action?: React.ReactNode;
}) {
  const ui = useUI();
  const { colors: C } = useBulsaLook();
  const input = <TextInput ref={inputRef} accessibilityLabel={label} placeholderTextColor={C.muted} {...props}
    onChangeText={props.onChangeText && (text => { typingSound(props.value, text); props.onChangeText?.(text); })}
    style={[ui.input, grouped && ui.groupedInput, props.style]} />;
  return <View style={grouped ? { gap: 4 } : [ui.card, { gap: 4 }]}>
    <Text style={ui.caption}>{label}</Text>
    {action ? <View style={ui.fieldRow}>{input}{action}</View> : input}
    {!!issue && <Text accessibilityLiveRegion="polite" style={ui.error}>{issue}</Text>}
  </View>;
}
/** round: only the arrow, on a round button, for a header with the title beside it (see ScreenTop). */
export function BackButton({ disabled = false, onPress, title = '‹ Back', round = false }: { disabled?: boolean; onPress?: () => void; title?: string; round?: boolean }) {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const ui = useUI();
  const { colors: C } = useBulsaLook();
  // The ‹ of the title is drawn as an icon.
  const arrow = title.startsWith('‹ ');
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled }} disabled={disabled} onPress={() => { interactionSound('close'); if (onPress) onPress(); else if (canGoBack) router.back(); else router.replace('/'); }} style={({ pressed }) => [round ? ui.round : ui.back, (pressed || disabled) && { opacity: 0.65 }]}>{round ? <BulsaSymbol name={BACK} size={24} tintColor={C.text} accessible={false} />
    : <>{arrow && <BulsaSymbol name={BACK} size={20} tintColor={C.accent} accessible={false} style={{ marginLeft: -7, marginRight: -2 }} />}<Text style={ui.backLabel}>{arrow ? title.slice(2) : title}</Text></>}</Pressable>;
}
export function ReadState({ loading, error, retry }: { loading: boolean; error: string; retry: () => void }) {
  const ui = useUI();
  return <View style={ui.card}><Text accessibilityLiveRegion="polite" style={error ? ui.error : ui.body}>{loading ? 'Reading your records…' : error}</Text>{!loading && error ? <BulsaButton title="Try Again" onPress={retry} /> : null}</View>;
}
// A quiet background refresh failed while older figures are showing: keep them and say so.
export function RefreshError({ error, retry }: { error: string; retry: () => void }) {
  const ui = useUI();
  if (!error) return null;
  return <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 }}>
    <Text style={[ui.error, { flexShrink: 1 }]}>Could not refresh. Showing your last records.</Text>
    <Pressable accessibilityRole="button" onPress={withInteractionSound(retry)} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 }}>
      <Text style={ui.backLabel}>Try Again</Text>
    </Pressable>
  </View>;
}
export function useUI() { return useBulsaStyles(useWindowDimensions().fontScale > 1.3 ? largeStyles : usualStyles); }
const usualStyles = (C: BulsaColors) => createStyles(C, 1), largeStyles = (C: BulsaColors) => createStyles(C, 2);
const createStyles = (C: BulsaColors, fontScale: number) => StyleSheet.create({
  back: { minHeight: 48, minWidth: 48, maxWidth: '100%', alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, marginLeft: -12, borderRadius: 12 },
  backLabel: { color: C.accent, fontSize: 16, lineHeight: 24, fontWeight: '600', flexShrink: 1 },
  // Round buttons of a header: Back, Close and Settings.
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface, boxShadow: cardShadow(C) },
  // One line stands 44 high, but wrapped lines sit closer together than that.
  title: { color: C.text, ...displayText(C, 28, 36), paddingVertical: 4, ...liftHeading(C) },
  heading: { color: C.text, ...headingText(C, fontScale), ...liftHeading(C) },
  body: { color: C.text, fontSize: 16, lineHeight: 24 },
  caption: { color: C.muted, fontSize: 14, lineHeight: 20 },
  error: { color: C.warning, fontSize: 16, lineHeight: 24 },
  card: { backgroundColor: C.surface, borderRadius: SHAPE.card, padding: CARD_PADDING, gap: 16, boxShadow: cardShadow(C) },
  // The ring keeps its edge visible: this color is close to the page in Denim light.
  soft: { backgroundColor: C.soft, borderRadius: SHAPE.card, padding: CARD_PADDING, gap: 8, boxShadow: buttonShadow(C) },
  input: { borderBottomWidth: 1, borderBottomColor: C.outline, color: C.text, fontSize: 18, minHeight: 48, paddingVertical: 8, paddingHorizontal: 0 },
  groupedInput: { borderWidth: 1, borderColor: C.outline, borderRadius: 16, paddingHorizontal: 14, flexGrow: 1, minWidth: 130 },
  fieldRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'center' },
  // The main figure of a card or review, and two smaller sizes.
  amount: { color: C.text, ...displayText(C, 36, 44) },
  amountMedium: { color: C.text, ...displayText(C, 32, 40) },
  amountSmall: { color: C.text, ...displayText(C, 24, 32) },
  choice: { minHeight: 48, paddingHorizontal: 14, paddingVertical: 10, borderRadius: SHAPE.pill, backgroundColor: C.button, boxShadow: buttonShadow(C), justifyContent: 'center' },
  // A ring, so choosing never changes the size.
  selected: { backgroundColor: C.selected, boxShadow: `0px 0px 0px 2px ${C.accent}` },
});
