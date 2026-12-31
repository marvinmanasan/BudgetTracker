import { Pressable, Text } from 'react-native';
import { cardShadow } from '../constants/raised';
import { SHAPE } from '../constants/shape';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { withInteractionSound, type InteractionSound } from '../services/feedback';
import { BulsaSymbol } from './bulsa-symbol';

// Small parts of Activity, its calendar, its filters and Compare months.

const EARLIER = { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' } as const;
const LATER = { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' } as const;

/** The round arrow beside a month or a year, on a card or a sheet. */
export function RoundArrow({ later = false, label, disabled, sound, onPress }: { later?: boolean; label: string; disabled: boolean; sound?: InteractionSound; onPress: () => void }) {
  const { colors: C } = useBulsaLook();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={withInteractionSound(onPress, sound)}
    style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: C.soft, opacity: pressed ? 0.65 : 1 })}>
    <BulsaSymbol name={later ? LATER : EARLIER} size={24} tintColor={C.text} accessible={false} style={{ opacity: disabled ? 0.4 : 1 }} />
  </Pressable>;
}

/** One of several choices, by name only. raised: on the page, not on a sheet. */
export function ChoicePill({ label, selected, raised = false, sound = 'tap', accessibilityLabel = label, onPress }: {
  label: string; selected: boolean; raised?: boolean; sound?: InteractionSound; accessibilityLabel?: string; onPress: () => void;
}) {
  const { colors: C } = useBulsaLook();
  const face = raised ? C.surface : C.soft;
  // The border is always there, so choosing never changes the size.
  return <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={accessibilityLabel} onPress={withInteractionSound(onPress, sound)}
    style={({ pressed }) => ({ minHeight: 48, maxWidth: '100%', paddingVertical: 6, paddingHorizontal: 14, justifyContent: 'center', borderRadius: SHAPE.pill, borderWidth: 2, borderColor: selected ? C.accent : face, backgroundColor: selected ? C.selected : face, boxShadow: raised && !selected ? cardShadow(C) : undefined, opacity: pressed ? 0.75 : 1 })}>
    <Text style={{ textAlign: 'center', fontSize: 15, lineHeight: 20, fontWeight: selected ? '600' : '500', color: C.text }}>{label}</Text>
  </Pressable>;
}
