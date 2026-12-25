import { useEffect, type ReactNode } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { displayText } from '../constants/type';
import { TILE_EDGE } from '../constants/raised';
import { TILE_COLORS, TILE_ICON, type TileHue } from '../constants/bulsa';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import type { SymbolName } from '../lib/category-icons';
import { typingSound, withInteractionSound } from '../services/feedback';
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

/** An amount typed at the end of its row. */
export function AmountInputRow({ title, text, label, value, minWidth = 88, autoFocus = false, disabled = false, onChange }: { title: string; text?: string; label: string; value: string; minWidth?: number; autoFocus?: boolean; disabled?: boolean; onChange: (value: string) => void }) {
  const { colors: C } = useBulsaLook(), { fontScale } = useResponsive(), large = fontScale > 1.3;
  // The box grows with the number, which would otherwise scroll out of sight.
  const width = Math.max(minWidth, 46 + 13 * value.length) * Math.max(1, fontScale);
  return <View style={{ minHeight: 72, paddingVertical: 12, flexDirection: large ? 'column' : 'row', alignItems: large ? 'flex-start' : 'center', gap: 12 }}>
    <View style={{ flexGrow: 1, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <PaydayTile icon={PaydayIcons.cash} hue="green" />
      <PaydayRowText title={title} text={text} />
    </View>
    <View style={{ width, maxWidth: '100%', minHeight: 48, paddingHorizontal: 11, borderRadius: 12, borderWidth: 1, borderColor: C.outline, backgroundColor: C.background, flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      <Text accessible={false} style={{ ...displayText(C, 20), color: C.text }}>₱</Text>
      <TextInput accessibilityLabel={label} value={value} onChangeText={next => { typingSound(value, next); onChange(next); }} editable={!disabled} maxLength={10} keyboardType="decimal-pad" selectTextOnFocus autoFocus={autoFocus}
        style={{ flex: 1, minWidth: 0, minHeight: 46, padding: 0, ...displayText(C, 20), letterSpacing: 0, color: C.text, fontVariant: ['tabular-nums', 'lining-nums'] }} />
    </View>
  </View>;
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
