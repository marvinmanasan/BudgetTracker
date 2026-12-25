import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { interactionSound } from '../services/feedback';
import { useUI } from './bulsa-form';
import { BulsaSymbol } from './bulsa-symbol';
import { IconTile, Icons, type SymbolName } from './bulsa-ui';
import { RowLine } from './flow-parts';

/** Icons and tile colors of the rows in Budgets, as drawn. */
export const ManageIcons = {
  bills: { ios: 'scroll', android: 'receipt_long', web: 'receipt_long', hue: 'gold' },
  limits: { ios: 'gauge', android: 'speed', web: 'speed', hue: 'orange' },
  categories: { ios: 'tag', android: 'sell', web: 'sell', hue: 'plum' },
  warnings: { ios: 'bell', android: 'notifications', web: 'notifications', hue: 'red' },
  savings: { ios: 'banknote', android: 'savings', web: 'savings', hue: 'green' },
  history: { ...Icons.history, hue: 'slate' },
  plans: { ...Icons.calendar, hue: 'blue' },
} satisfies Record<string, SymbolName>;

/**
 * A row of the Manage card on Budgets: the title keeps its room and a value that is too long wraps in what is left.
 * The line sits above each row, so the card hides the first one.
 */
export function ManageRow({ icon, title, value, onPress, warning = false }: { icon: SymbolName; title: string; value: string; onPress: () => void; warning?: boolean }) {
  const { colors: C } = useBulsaLook();
  const { compact, fontScale } = useResponsive();
  const stack = fontScale > 1.3 || (compact && fontScale > 1.15);
  return <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${value}`} onPress={() => { interactionSound('tap'); onPress(); }}
    style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
    <IconTile icon={icon} />
    <RowLine top={-1} />
    <View style={[styles.text, stack && styles.stacked]}>
      <Text style={[styles.title, !stack && styles.keeps, { color: C.text }]}>{title}</Text>
      <Text style={[styles.value, !stack && styles.right, { color: warning ? C.warning : C.muted }]}>{value}</Text>
    </View>
    <BulsaSymbol name={Icons.chevron} size={20} tintColor={C.muted} accessible={false} style={styles.chevron} />
  </Pressable>;
}

/** The one Manage card: rows from several components sit inside it. The first row's line falls outside the clipped edge. */
export function ManageCard({ children }: { children: ReactNode }) {
  const ui = useUI();
  return <View style={[ui.card, { paddingVertical: 0, paddingHorizontal: 16, gap: 0 }]}>
    <View style={{ overflow: 'hidden' }}>{children}</View>
  </View>;
}

export function ManageSection({ children }: { children: ReactNode }) {
  const ui = useUI();
  return <>
    <Text accessibilityRole="header" style={[ui.heading, { marginTop: 8 }]}>Manage</Text>
    <ManageCard>{children}</ManageCard>
  </>;
}

/** A row with a line under its title, and an amount before the arrow. */
export function DoorRow({ icon, title, text, warning = false, spoken, children, onPress }: { icon: SymbolName; title: string; text: string; warning?: boolean; spoken: string; children?: ReactNode; onPress: () => void }) {
  const { colors: C } = useBulsaLook(), { fontScale } = useResponsive();
  return <Pressable accessibilityRole="button" accessibilityLabel={spoken} onPress={() => { interactionSound('open'); onPress(); }}
    style={({ pressed }) => [styles.row, styles.tall, pressed && styles.pressed]}>
    <IconTile icon={icon} />
    <RowLine top={-1} />
    {/* Large text: the amount goes under the words. */}
    <View style={[styles.door, fontScale > 1.3 && styles.stacked]}>
      <View style={fontScale > 1.3 ? null : styles.wide}>
        <Text style={[styles.title, { color: C.text }]}>{title}</Text>
        <Text style={[styles.value, { color: warning ? C.warning : C.muted }]}>{text}</Text>
      </View>
      {children}
    </View>
    <BulsaSymbol name={Icons.chevron} size={20} tintColor={C.muted} accessible={false} style={styles.chevron} />
  </Pressable>;
}

const styles = StyleSheet.create({
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12 },
  pressed: { opacity: 0.75 },
  text: { flex: 1, minWidth: 0, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: 2 },
  title: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  wide: { flex: 1 },
  keeps: { flexShrink: 0, maxWidth: '65%' },
  right: { flex: 1, textAlign: 'right' },
  chevron: { marginRight: -7 },
  tall: { minHeight: 72, paddingVertical: 10 },
  door: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  value: { flexShrink: 1, fontSize: 14, lineHeight: 20 },
});
