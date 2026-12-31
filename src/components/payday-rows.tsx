import type { ReactNode } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { displayText } from '../constants/type';
import { TILE_EDGE } from '../constants/raised';
import { tileColors, type TileHue } from '../constants/bulsa';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import type { SymbolName } from '../lib/category-icons';
import { typingSound, withInteractionSound } from '../services/feedback';
import { useUI } from './bulsa-form';
import { BulsaSymbol } from './bulsa-symbol';
import { SwitchTrack } from './bulsa-switch';
import { Icons } from './bulsa-ui';

// The rows of the payday screens: a colored tile, a title, and what it is set to.
const sym = (ios: string, android: string): SymbolName => ({ ios, android, web: android });
export const PaydayIcons = { date: sym('calendar', 'event'), bell: sym('bell.fill', 'notifications'), limit: sym('gauge.medium', 'speed'), cash: Icons.cash };

export function PaydayTile({ icon, hue }: { icon: SymbolName; hue: TileHue }) {
  const { colors: C, dark } = useBulsaLook(), { fontScale } = useResponsive();
  // With very large text, the words need the room more than the picture does.
  if (fontScale > 1.6) return null;
  const tile = tileColors(C, dark, hue);
  const size = Math.ceil(40 * Math.min(1.5, Math.max(1, fontScale)));
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: tile.face, alignItems: 'center', justifyContent: 'center', boxShadow: C.paleTiles ? undefined : TILE_EDGE }}>
    <BulsaSymbol filled name={icon} size={24} tintColor={tile.ink} accessible={false} />
  </View>;
}

/** The white card around the rows. */
export function PaydayCard({ children }: { children: ReactNode }) {
  return <View style={[useUI().card, { paddingVertical: 3, gap: 0 }]}>{children}</View>;
}
/** Lies on the top edge of the next row, so it takes no height. full: between rows without a picture. */
export function PaydayDivider({ full = false }: { full?: boolean }) {
  const { colors: C } = useBulsaLook(), { fontScale } = useResponsive();
  return <View style={{ height: 1, marginBottom: -1, marginLeft: full || fontScale > 1.6 ? 0 : 52, backgroundColor: C.track }} />;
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
    <View style={{ width, maxWidth: '100%', minHeight: 48, paddingHorizontal: 11, borderRadius: 16, borderWidth: 1, borderColor: C.outline, backgroundColor: C.background, flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      <Text accessible={false} style={{ ...displayText(C, 20), color: C.text }}>₱</Text>
      <TextInput accessibilityLabel={label} value={value} onChangeText={next => { typingSound(value, next); onChange(next); }} editable={!disabled} maxLength={10} keyboardType="decimal-pad" selectTextOnFocus autoFocus={autoFocus}
        style={{ flex: 1, minWidth: 0, minHeight: 46, padding: 0, ...displayText(C, 20), letterSpacing: 0, color: C.text, fontVariant: ['tabular-nums', 'lining-nums'] }} />
    </View>
  </View>;
}

/** The whole row is the switch. It moves at once; whoever owns it saves after. */
export function PaydaySwitch({ title, text, value, onChange, disabled = false, icon = PaydayIcons.bell, hue = 'red' }: { /** null: no picture. */ icon?: SymbolName | null; hue?: TileHue; title: string; text: string; value: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="switch" accessibilityLabel={title} accessibilityHint={text} accessibilityState={{ checked: value, disabled }} disabled={disabled}
    onPress={withInteractionSound(() => onChange(!value), 'toggle')} style={({ pressed }) => [row, pressed && { opacity: 0.75 }]}>
    {icon && <PaydayTile icon={icon} hue={hue} />}
    <PaydayRowText title={title} text={text} />
    <SwitchTrack value={value} />
  </Pressable>;
}
