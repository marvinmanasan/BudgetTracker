import { useEffect, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { TILE_EDGE } from '../constants/raised';
import { TILE_COLORS, TILE_ICON, type TileHue } from '../constants/bulsa';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import type { SymbolName } from '../lib/category-icons';
import { withInteractionSound } from '../services/feedback';
import { useUI } from './bulsa-form';
import { BulsaSymbol } from './bulsa-symbol';
import { Icons } from './bulsa-ui';

// The rows of the payday screens: a colored tile, a title, and what it is set to.
const sym = (ios: string, android: string): SymbolName => ({ ios, android, web: android });
export const PaydayIcons = { date: sym('calendar', 'event'), bell: sym('bell.fill', 'notifications'), limit: sym('gauge.medium', 'speed'), cash: Icons.cash };

export function PaydayTile({ icon, hue }: { icon: SymbolName; hue: TileHue }) {
  const { dark } = useBulsaLook(), { fontScale } = useResponsive();
  // With very large text, the words need the room more than the picture does.
  if (fontScale > 1.6) return null;
  const size = Math.ceil(40 * Math.min(1.5, Math.max(1, fontScale)));
  return <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: TILE_COLORS[hue][dark ? 'dark' : 'light'], alignItems: 'center', justifyContent: 'center', boxShadow: TILE_EDGE }}>
    <BulsaSymbol filled name={icon} size={24} tintColor={TILE_ICON} accessible={false} />
  </View>;
}

/** The white card around the rows. */
export function PaydayCard({ children }: { children: ReactNode }) {
  return <View style={[useUI().card, { paddingVertical: 0, paddingHorizontal: 16, gap: 0 }]}>{children}</View>;
}
/** Lies on the top edge of the next row, so it takes no height. */
export function PaydayDivider() {
  const { colors: C } = useBulsaLook(), { fontScale } = useResponsive();
  return <View style={{ height: 1, marginBottom: -1, marginLeft: fontScale > 1.6 ? 0 : 52, backgroundColor: C.track }} />;
}

const row = { minHeight: 64, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 } as const;

/** Title and what is under it, for a row of any kind. */
export function PaydayRowText({ title, text, value }: { title: string; text?: string; value?: string }) {
  const ui = useUI(), { fontScale } = useResponsive(), oneLine = !!value && fontScale <= 1.15;
  return <View style={{ flex: 1, minWidth: 0, flexDirection: oneLine ? 'row' : 'column', alignItems: oneLine ? 'center' : 'stretch', columnGap: 8 }}>
    <Text style={[ui.body, { fontWeight: '600', flexGrow: value ? 1 : 0, flexShrink: 1 }]}>{title}</Text>
    {!!(text || value) && <Text style={[ui.caption, { lineHeight: 20, flexShrink: 1 }]}>{text || value}</Text>}
  </View>;
}

/** Opens something. value stands at the end of the line, text under the title. */
export function PaydayRow({ icon, hue, title, text, value, edge = false, hint, spoken, onPress }: { icon: SymbolName; hue: TileHue; title: string; text?: string; value?: string; /** The arrow stands 7 further right, as on the everyday screen. */ edge?: boolean; hint?: string; /** Said instead of text. */ spoken?: string; onPress: () => void }) {
  const { colors: C } = useBulsaLook();
  return <Pressable accessibilityRole="button" accessibilityLabel={[title, spoken ?? text, value].filter(Boolean).join(', ')} accessibilityHint={hint} onPress={withInteractionSound(onPress, 'open')}
    style={({ pressed }) => [row, { paddingVertical: 8 }, pressed && { opacity: 0.65 }]}>
    <PaydayTile icon={icon} hue={hue} />
    <PaydayRowText title={title} text={text} value={value} />
    <BulsaSymbol name={Icons.chevron} size={20} tintColor={C.muted} accessible={false} style={edge && { marginRight: -7 }} />
  </Pressable>;
}

// The thumb slides in 200 ms while the color changes in 160 ms.
const SLIDE = { duration: 200, easing: Easing.bezier(0.16, 1, 0.3, 1) }, COLOR = { duration: 160, easing: Easing.bezier(0.25, 0.1, 0.25, 1) };

/** The whole row is the switch. It moves at once; whoever owns it saves after. */
export function PaydaySwitch({ title, text, value, onChange, disabled = false, icon = PaydayIcons.bell, hue = 'red' }: { icon?: SymbolName; hue?: TileHue; title: string; text: string; value: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  const { colors: C, dark } = useBulsaLook();
  const at = useSharedValue(value ? 1 : 0), green = useSharedValue(value ? 1 : 0);
  useEffect(() => { at.set(withTiming(value ? 1 : 0, SLIDE)); green.set(withTiming(value ? 1 : 0, COLOR)); }, [at, green, value]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: at.get() * 20 }] }));
  const on = useAnimatedStyle(() => ({ opacity: green.get() }));
  const track = { width: 52, height: 32, borderRadius: 16 } as const;
  return <Pressable accessibilityRole="switch" accessibilityLabel={title} accessibilityHint={text} accessibilityState={{ checked: value, disabled }} disabled={disabled}
    onPress={withInteractionSound(() => onChange(!value), 'toggle')} style={({ pressed }) => [row, pressed && { opacity: 0.75 }]}>
    <PaydayTile icon={icon} hue={hue} />
    <PaydayRowText title={title} text={text} />
    <View style={[track, { backgroundColor: C.outline }]}>
      <Animated.View style={[track, { position: 'absolute', backgroundColor: TILE_COLORS.green[dark ? 'dark' : 'light'] }, on]} />
      <View style={[track, { position: 'absolute', boxShadow: 'inset 0px 1px 3px rgba(0,0,0,0.25)' }]} />
      <Animated.View style={[{ position: 'absolute', left: 4, top: 4, width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF', boxShadow: '0px 1px 3px rgba(0,0,0,0.35)' }, thumb]} />
    </View>
  </Pressable>;
}
