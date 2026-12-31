import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CARD_PADDING, SHAPE } from '../constants/shape';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { interactionSound } from '../services/feedback';
import { useUI } from './bulsa-form';
import { BulsaSymbol } from './bulsa-symbol';
import { IconTile, Icons, type SymbolName } from './bulsa-ui';
import { RowLine } from './flow-parts';
import { cardLook, SectionTop } from './overview-parts';

/** Icons and tile colors of the tiles in Budgets, as drawn. */
export const ManageIcons = {
  bills: { ios: 'scroll', android: 'receipt_long', web: 'receipt_long', hue: 'gold' },
  categories: { ios: 'tag', android: 'sell', web: 'sell', hue: 'plum' },
  warnings: { ios: 'bell', android: 'notifications', web: 'notifications', hue: 'red' },
  savings: { ios: 'banknote', android: 'savings', web: 'savings', hue: 'green' },
} satisfies Record<string, SymbolName>;

/**
 * A row of the limits card on Budgets, with what it is set to under its title. spoken: said after the value, not shown.
 * The line sits above each row, so the card hides the first one.
 */
export function ManageRow({ title, spoken, value, onPress, warning = false }: { title: string; spoken?: string; value: string; onPress: () => void; warning?: boolean }) {
  const { colors: C } = useBulsaLook();
  return <Pressable accessibilityRole="button" accessibilityLabel={[title, value, spoken].filter(Boolean).join(', ')} onPress={() => { interactionSound('tap'); onPress(); }}
    style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
    <View pointerEvents="none" style={[styles.line, { backgroundColor: C.track }]} />
    <View style={styles.text}>
      <Text style={[styles.title, { color: C.text }]}>{title}</Text>
      <Text style={[styles.value, { color: warning ? C.warning : C.muted }]}>{value}</Text>
    </View>
    <BulsaSymbol name={Icons.chevron} size={20} tintColor={C.muted} accessible={false} style={styles.chevron} />
  </Pressable>;
}

/** One card of rows: rows from several components sit inside it. The first row's line falls outside the clipped edge. */
export function ManageCard({ children }: { children: ReactNode }) {
  const ui = useUI();
  return <View style={[ui.card, { paddingVertical: 3, gap: 0 }]}>
    <View style={{ overflow: 'hidden' }}>{children}</View>
  </View>;
}

/** Everything about spending limits, under one heading. link: at the end of the heading. above: what stands between the heading and the rows. */
export function LimitsSection({ link, above, children }: { link?: ReactNode; above?: ReactNode; children: ReactNode }) {
  return <View style={styles.section}>
    <SectionTop title="Spending limits">{link}</SectionTop>
    {above}
    <ManageCard>{children}</ManageCard>
  </View>;
}

// Two tiles side by side while both fit. With larger text each takes a row of its own.
const TILE = 160, GAP = 10;

/** The features of Budgets, two in a row, so none hides at the end of a list. */
export function TileGrid({ children }: { children: ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

export function FeatureTile({ icon, title, value, warning = false, onPress }: { icon: SymbolName; title: string; value: string; warning?: boolean; onPress: () => void }) {
  const { colors: C } = useBulsaLook(), { fontScale, contentWidth } = useResponsive();
  const room = TILE * Math.max(1, fontScale), wide = room * 2 + GAP > contentWidth;
  const chevron = <BulsaSymbol name={Icons.chevron} size={20} tintColor={C.muted} accessible={false} style={styles.chevron} />;
  const words = <View style={styles.wide}>
    <Text style={[styles.title, !wide && styles.tileTitle, { color: C.text }]}>{title}</Text>
    <Text style={[styles.value, { color: warning ? C.warning : C.muted }]}>{value}</Text>
  </View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={[title, value].filter(Boolean).join(', ')} onPress={() => { interactionSound('open'); onPress(); }}
    style={({ pressed }) => [cardLook(C), styles.tile, wide ? styles.tileRow : { flexGrow: 1, width: room }, pressed && styles.pressed]}>
    <IconTile icon={icon} size={wide ? 40 : 36} />
    {words}
    {wide && chevron}
  </Pressable>;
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
  line: { position: 'absolute', top: -1, left: 0, right: 0, height: 1 },
  section: { gap: 10 },
  text: { flex: 1, minWidth: 0, paddingVertical: 10 },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: 2 },
  title: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  wide: { flex: 1, minWidth: 0 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  tile: { minWidth: 0, minHeight: 68, paddingVertical: 12, paddingHorizontal: 12, borderRadius: SHAPE.tile, flexDirection: 'row', alignItems: 'center', gap: 9 },
  tileTitle: { fontSize: 15, lineHeight: 20 },
  // width and not flexBasis, which would keep its value from before a change of size (see fitBox).
  tileRow: { width: '100%', paddingHorizontal: CARD_PADDING, gap: 12 },
  chevron: { marginRight: -7 },
  tall: { minHeight: 72, paddingVertical: 10 },
  door: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  value: { flexShrink: 1, fontSize: 14, lineHeight: 20 },
});
