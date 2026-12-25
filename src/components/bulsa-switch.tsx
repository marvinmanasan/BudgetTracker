import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { TILE_COLORS } from '../constants/bulsa';
import { useBulsaLook } from '../hooks/use-bulsa-theme';

// The thumb slides in 200 ms while the color changes in 160 ms.
const SLIDE = { duration: 200, easing: Easing.bezier(0.16, 1, 0.3, 1) }, COLOR = { duration: 160, easing: Easing.bezier(0.25, 0.1, 0.25, 1) };
const TRACK = { width: 52, height: 32, borderRadius: 16 } as const;

/** Only the picture, for a row that is a switch as a whole. */
export function SwitchTrack({ value }: { value: boolean }) {
  const { colors: C, dark } = useBulsaLook();
  const at = useSharedValue(value ? 1 : 0), green = useSharedValue(value ? 1 : 0);
  useEffect(() => { at.set(withTiming(value ? 1 : 0, SLIDE)); green.set(withTiming(value ? 1 : 0, COLOR)); }, [at, green, value]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: at.get() * 20 }] }));
  const on = useAnimatedStyle(() => ({ opacity: green.get() }));
  return <View style={[TRACK, { backgroundColor: C.outline }]}>
    <Animated.View style={[TRACK, { position: 'absolute', backgroundColor: TILE_COLORS.green[dark ? 'dark' : 'light'] }, on]} />
    <View style={[TRACK, { position: 'absolute', boxShadow: 'inset 0px 1px 3px rgba(0,0,0,0.25)' }]} />
    <Animated.View style={[{ position: 'absolute', left: 4, top: 4, width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF', boxShadow: '0px 1px 3px rgba(0,0,0,0.35)' }, thumb]} />
  </View>;
}

/** The one switch of Bulsa, at the end of a row. It moves as soon as value changes; whoever owns it saves after. */
export function BulsaSwitch({ value, onValueChange, accessibilityLabel, accessibilityHint, disabled = false }: {
  value: boolean; onValueChange: (value: boolean) => void; accessibilityLabel: string; accessibilityHint?: string; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="switch" accessibilityLabel={accessibilityLabel} accessibilityHint={accessibilityHint} accessibilityState={{ checked: value, disabled }}
    disabled={disabled} hitSlop={12} onPress={() => onValueChange(!value)} style={({ pressed }) => ({ opacity: disabled ? 0.45 : pressed ? 0.75 : 1 })}>
    <SwitchTrack value={value} />
  </Pressable>;
}
