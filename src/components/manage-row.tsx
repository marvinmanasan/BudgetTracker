import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { interactionSound } from '../services/feedback';
import { BulsaSymbol } from './bulsa-symbol';
import { IconTile, Icons, type SymbolName } from './bulsa-ui';

/** Icons and tile colors of the rows in Budgets, as drawn. */
export const ManageIcons = {
  limits: { ios: 'gauge', android: 'speed', web: 'speed', hue: 'orange' },
  categories: { ios: 'tag', android: 'sell', web: 'sell', hue: 'plum' },
  savings: { ...Icons.target, hue: 'green' },
  history: { ...Icons.history, hue: 'slate' },
  plans: { ...Icons.calendar, hue: 'blue' },
} satisfies Record<string, SymbolName>;

/**
 * A row of the Manage card on Budgets: the title keeps its room and a long value wraps under itself.
 * The line sits above each row, so the card hides the first one (see ManageCard).
 */
export function ManageRow({ icon, title, value, onPress, warning = false }: { icon: SymbolName; title: string; value: string; onPress: () => void; warning?: boolean }) {
  const { colors: C } = useBulsaTheme();
  const { compact, fontScale } = useResponsive();
  const stack = fontScale > 1.3 || (compact && fontScale > 1.15);
  return <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${value}`} onPress={() => { interactionSound('tap'); onPress(); }}
    style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
    <IconTile icon={icon} />
    {/* The line starts under the text, not under the tile. */}
    <View pointerEvents="none" style={[styles.line, { left: Math.ceil(40 * Math.min(1.5, fontScale)) + 12, backgroundColor: C.track }]} />
    <View style={[styles.text, stack && styles.stacked]}>
      <Text style={[styles.title, !stack && styles.wide, { color: C.text }]}>{title}</Text>
      <Text style={[styles.value, !stack && { maxWidth: 96 * fontScale, textAlign: 'right' }, { color: warning ? C.warning : C.muted }]}>{value}</Text>
    </View>
    <BulsaSymbol name={Icons.chevron} size={20} tintColor={C.muted} accessible={false} />
  </Pressable>;
}

const styles = StyleSheet.create({
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12 },
  pressed: { opacity: 0.75 },
  text: { flex: 1, minWidth: 0, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: 2 },
  line: { position: 'absolute', right: 0, top: -1, height: 1 },
  title: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  wide: { flex: 1 },
  value: { flexShrink: 1, fontSize: 14, lineHeight: 20 },
});
