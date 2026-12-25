import { memo } from 'react';
import { Pressable, Text, View, type ViewStyle } from 'react-native';
import { TILE_COLORS, TILE_ICON, type BulsaColors, type TileHue } from '../constants/bulsa';
import { pocketLook } from '../constants/fabrics';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import type { SymbolName } from '../lib/category-icons';
import { choiceKey } from '../lib/choices';
import { chipWord } from '../lib/pocket-finds';
import { withInteractionSound } from '../services/feedback';
import { useUI } from './bulsa-form';
import { BulsaSymbol } from './bulsa-symbol';
import { Icons } from './bulsa-ui';
import { amountFont } from './money-text';

// Small parts shared by Overview, Wallets and quick add.

const symbol = (ios: string, android: string): SymbolName => ({ ios, android, web: android });
export const DailyIcons = {
  wrap: symbol('scroll', 'receipt_long'),
  payday: symbol('calendar', 'event'),
  alkansya: symbol('banknote', 'savings'),
  patches: symbol('rosette', 'workspace_premium'),
  ride: symbol('bus', 'directions_bus'),
  cup: symbol('cup.and.saucer', 'local_cafe'),
  drag: symbol('line.3.horizontal', 'drag_indicator'),
  thread: symbol('scribble', 'gesture'),
  look: symbol('paintpalette', 'palette'),
  tap: symbol('hand.tap', 'touch_app'),
  note: symbol('note.text', 'sticky_note_2'),
};

/** The pocket's fabric: the one chosen for the look that is on. */
export function usePocketLook() {
  const { preferences: { themeStyle, pocketFabrics }, dark } = useBulsaTheme();
  return pocketLook(pocketFabrics?.[themeStyle] ?? 'theme', themeStyle, dark);
}

export function useAmountFont() {
  const { preferences, colors } = useBulsaTheme();
  return amountFont(preferences.themeStyle, colors.font);
}

export const cardLook = (C: BulsaColors): ViewStyle => ({
  backgroundColor: C.surface, borderRadius: 20,
  boxShadow: `0px 0px 0px 1px ${C.ring}, 0px 1px 2px ${C.shadow}, 0px 8px 16px -4px ${C.shadow}`,
});

/** A colored tile with a cream icon. hue: one of the eight, or any two colors of its own. */
export const HueTile = memo(function HueTile({ icon, hue, color, ink, size = 40 }: { icon: SymbolName; hue?: TileHue; color?: string; ink?: string; size?: 32 | 40 }) {
  const { dark } = useBulsaTheme();
  const { fontScale } = useResponsive();
  const box = Math.ceil(size * Math.min(1.5, fontScale));
  return <View style={{
    width: box, height: box, borderRadius: Math.round(box * 0.3), alignItems: 'center', justifyContent: 'center',
    backgroundColor: color ?? TILE_COLORS[hue ?? 'slate'][dark ? 'dark' : 'light'],
    boxShadow: 'inset 0px 1px 0px rgba(255,255,255,0.22), inset 0px -1px 0px rgba(0,0,0,0.18)',
  }}>
    {/* The symbol grows with the text by itself, so it starts from a size that still fits the tile. */}
    <BulsaSymbol name={icon} size={Math.round((size === 40 ? 24 : 20) * Math.min(1, 1.5 / fontScale))} tintColor={ink ?? TILE_ICON} accessible={false} />
  </View>;
});

const CATEGORY_HUES: Record<string, TileHue> = { food: 'red', transport: 'blue', bills: 'gold', shopping: 'plum', school: 'teal', other: 'slate' };
export const categoryHue = (category: string): TileHue => Object.hasOwn(CATEGORY_HUES, choiceKey(category)) ? CATEGORY_HUES[choiceKey(category)] : 'slate';

const CUPS = new Set(['kape', 'coffee', 'tea', 'milk tea', 'milktea']);
/** Rides and coffee get their own small picture; every other quick add shows its category. */
export function quickAddTile(name: string, category: string, symbolFor: (name: string) => SymbolName): { icon: SymbolName; hue: TileHue } {
  const word = chipWord(name);
  if (word === 'ride') return { icon: DailyIcons.ride, hue: 'blue' };
  if (CUPS.has(word)) return { icon: DailyIcons.cup, hue: 'orange' };
  return { icon: symbolFor(category), hue: categoryHue(category) };
}

/** "Budgets ›" at the end of a heading or a card's first line. */
export function EndLink({ title, onPress, accessibilityLabel, chevron = true }: { title: string; onPress: () => void; accessibilityLabel?: string; chevron?: boolean }) {
  const { colors: C } = useBulsaTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} onPress={withInteractionSound(onPress, 'open')}
    style={({ pressed }) => ({ minWidth: 48, minHeight: 48, marginVertical: -12, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 2, paddingLeft: 8, opacity: pressed ? 0.7 : 1 })}>
    <Text style={{ color: C.accent, fontSize: 16, lineHeight: 24, fontWeight: '600' }}>{title}</Text>
    {chevron && <BulsaSymbol name={Icons.chevron} size={20} tintColor={C.accent} accessible={false} style={{ marginRight: -7 }} />}
  </Pressable>;
}

/** A section heading with its link. It wraps when large text leaves no room for both. */
export function SectionTop({ title, children }: { title: string; children?: React.ReactNode }) {
  const ui = useUI();
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8, rowGap: 12 }}>
    <Text accessibilityRole="header" style={[ui.heading, { flexShrink: 1 }]}>{title}</Text>
    {children}
  </View>;
}
