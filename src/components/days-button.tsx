import { Pressable, Text } from 'react-native';
import { Motion } from '../constants/motion';
import { TILE_COLORS } from '../constants/bulsa';
import { buttonShadow } from '../constants/raised';
import { SHAPE } from '../constants/shape';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import type { SymbolName } from '../lib/category-icons';
import { withInteractionSound, type InteractionSound } from '../services/feedback';
import { BulsaSymbol } from './bulsa-symbol';
import { LABEL_ROOM } from '../constants/type';

// The green of a chosen "spent nothing".
const GREEN = { light: { face: '#DAEDDD', ring: TILE_COLORS.green.light, ink: '#1F5535' }, dark: { face: '#1E3B29', ring: '#93D3A6', ink: '#93D3A6' } };

/**
 * The buttons of the thread and payday screens: the main button with an arrow, and the "spent nothing" choices.
 * selected is said by a screen reader. Only a second button also changes its look, to green.
 */
export function DaysButton({ title, icon, secondary = false, selected, disabled = false, accessibilityLabel, sound = 'tap', onPress }: {
  title: string; icon?: SymbolName; secondary?: boolean; selected?: boolean; disabled?: boolean; accessibilityLabel?: string; sound?: InteractionSound; onPress: () => void;
}) {
  const { colors: C, dark } = useBulsaLook(), green = secondary && selected ? GREEN[dark ? 'dark' : 'light'] : null;
  const ink = green ? green.ink : secondary ? C.accent : C.onPrimary;
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} accessibilityState={{ disabled, selected }} disabled={disabled} onPress={withInteractionSound(onPress, sound)}
    style={({ pressed }) => [{ minHeight: 54, paddingHorizontal: 16, paddingVertical: 10, borderRadius: SHAPE.button, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
      green ? { backgroundColor: green.face, boxShadow: buttonShadow({ ...C, ring: green.ring }) } : secondary ? { backgroundColor: C.button, boxShadow: buttonShadow(C) }
        : { backgroundColor: C.primary },
      pressed && Motion.pressWide.look, disabled && { opacity: 0.75 }]}>
    {icon && <BulsaSymbol name={icon} size={20} tintColor={ink} accessible={false} />}
    <Text style={{ flexShrink: 1, fontSize: 16, lineHeight: 24, fontWeight: '600', textAlign: 'center', color: ink }}>{title}{LABEL_ROOM}</Text>
  </Pressable>;
}
