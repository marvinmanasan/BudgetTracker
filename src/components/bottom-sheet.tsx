// Parts of a sheet: the page of the entry forms, and what stands inside it and inside CenteredPopup.
import { useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SHAPE } from '../constants/shape';
import { displayText, liftHeading } from '../constants/type';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { KeyboardRoom } from '../hooks/use-fit';
import { useCurrentDate } from '../hooks/use-current-date';
import { useResponsive } from '../hooks/use-responsive';
import type { SymbolName } from '../lib/category-icons';
import { formatCentavos, parseAmountToCentavos } from '../lib/money';
import { estimateTextWidth, longestWord, popupContentWidth } from '../lib/responsive';
import { interactionSound, typingSound, withInteractionSound } from '../services/feedback';
import { BudgetCalendar } from './budget-calendar';
import { useUI } from './bulsa-form';
import { BulsaSymbol } from './bulsa-symbol';
import { ChangeAmounts, friendlyDate, Icons } from './bulsa-ui';

/** The title of a sheet at the left and a round X at the right. */
export function SheetTop({ title, onClose, disabled = false }: { title: string; onClose: () => void; disabled?: boolean }) {
  const ui = useUI(), { colors: C } = useBulsaLook(), { fontScale } = useResponsive();
  return <View style={styles.top}>
    {/* Large text needs a taller line, see headingText. */}
    <Text accessibilityRole="header" style={[styles.title, { color: C.text }, displayText(C, 22, fontScale > 1.3 ? 36 : 28), liftHeading(C)]}>{title}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel="Close" accessibilityState={{ disabled }} disabled={disabled} onPress={withInteractionSound(onClose, 'close')}
      style={({ pressed }) => [ui.round, { backgroundColor: C.soft, boxShadow: undefined }, (pressed || disabled) && styles.dim]}>
      <BulsaSymbol name={Icons.close} size={22} tintColor={C.text} accessible={false} />
    </Pressable>
  </View>;
}

const ABOVE_SHEET = 8;
/** A full screen that looks like an open sheet. header and footer stay in place while the rest scrolls. */
export function SheetScreen({ header, footer, scrollRef, children }: { header: ReactNode; footer?: ReactNode; scrollRef?: Ref<ComponentRef<typeof ScrollView>>; children: ReactNode }) {
  const { colors: C } = useBulsaLook(), { screenPadding } = useResponsive(), insets = useSafeAreaInsets();
  const sides = { paddingHorizontal: screenPadding }, top = insets.top + ABOVE_SHEET;
  return <View style={{ flex: 1, backgroundColor: C.background, paddingTop: top, paddingLeft: insets.left, paddingRight: insets.right }}>
    <View style={[styles.sheet, { backgroundColor: C.surface, paddingBottom: insets.bottom }]}>
      <View style={[styles.header, sides]}>{header}</View>
      {/* It measures itself from the sheet, and the keyboard is measured from the window. */}
      <KeyboardRoom offset={top} style={styles.fill}>
        <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, sides]}>{children}</ScrollView>
        {/* The line shows where the scrolling content ends. */}
        {!!footer && <View style={{ borderTopWidth: 1, borderColor: C.ring }}><View style={[styles.footer, sides]}>{footer}</View></View>}
      </KeyboardRoom>
    </View>
  </View>;
}

/** The big amount of a sheet. A field cannot shrink its own text, so a long amount or large text gets a size that fits. */
export function SheetAmount({ value, onChangeText, inputRef, issue, editable = true, ...props }: {
  value: string; onChangeText: (value: string) => void; inputRef?: Ref<ComponentRef<typeof TextInput>>; issue?: string; editable?: boolean;
} & Pick<TextInputProps, 'autoFocus' | 'onSubmitEditing' | 'returnKeyType'>) {
  const { colors: C } = useBulsaLook(), { contentWidth, fontScale } = useResponsive();
  const [focused, setFocused] = useState(false), [row, setRow] = useState(0);
  // The peso sign, then the figures.
  const ems = [...(value || '0.00')].reduce((sum, char) => sum + (char === '.' || char === ',' ? 0.25 : 0.63), 0.72);
  const size = Math.max(16, Math.min(48, Math.floor(((row || contentWidth - 88) - 4) / (ems * fontScale))));
  const height = Math.max(48, Math.ceil(size * 1.125 * fontScale));
  const sum = value.includes('+') ? parseAmountToCentavos(value) : null, canAdd = editable && /\d\s*$/.test(value);
  const plus = () => onChangeText(`${value}+`);
  return <View style={[styles.amount, { backgroundColor: C.soft, borderColor: issue ? C.warning : focused ? C.accent : C.soft }]}>
    <Text style={[styles.small, { color: C.muted }]}>Amount</Text>
    <View onLayout={({ nativeEvent }) => setRow(Math.floor(nativeEvent.layout.width))} style={styles.amountRow}>
      <Text accessible={false} style={[displayText(C, size), { height, lineHeight: height, color: C.text }, styles.peso]}>₱</Text>
      <TextInput ref={inputRef} accessibilityLabel="Amount" value={value} editable={editable} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={C.muted} selectionColor={C.accent} {...props}
        onChangeText={text => { typingSound(value, text); onChangeText(text); }} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        style={[styles.amountInput, displayText(C, size), { height, color: C.text }]} />
    </View>
    {!!value && <Pressable accessibilityRole="button" accessibilityLabel="Add another amount" accessibilityState={{ disabled: !canAdd }} disabled={!canAdd} onPress={withInteractionSound(plus)}
      style={({ pressed }) => [styles.plus, { backgroundColor: C.surface }, (pressed || !canAdd) && styles.dim]}>
      <BulsaSymbol name={Icons.plus} size={22} tintColor={C.accent} accessible={false} />
    </Pressable>}
    {sum !== null && <Text accessibilityLiveRegion="polite" style={[styles.small, { color: C.muted }]}>= {formatCentavos(sum)}</Text>}
    {!!issue && <Text accessibilityLiveRegion="polite" style={[styles.small, { color: C.warning }]}>{issue}</Text>}
  </View>;
}

/** One line of text in the same soft block. */
export function SheetField({ label, value, onChangeText, issue, ...props }: { label: string; value: string; onChangeText: (value: string) => void; issue?: string } & Omit<TextInputProps, 'style'>) {
  const { colors: C } = useBulsaLook(), field = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  return <Pressable accessible={false} onPress={() => field.current?.focus()} style={[styles.field, { backgroundColor: C.soft, borderColor: issue ? C.warning : focused ? C.accent : C.soft }]}>
    <Text accessibilityLiveRegion="polite" style={[styles.small, { color: issue ? C.warning : C.muted }]}>{issue || label}</Text>
    <TextInput ref={field} accessibilityLabel={label} value={value} placeholderTextColor={C.muted} {...props} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      onChangeText={text => { typingSound(value, text); onChangeText(text); }} style={[styles.fieldInput, { color: C.text }]} />
  </Pressable>;
}

/** Rows in one soft block. */
export function SheetRows({ children }: { children: ReactNode }) {
  const { colors: C } = useBulsaLook();
  return <View style={[styles.rows, { backgroundColor: C.soft }]}>{children}</View>;
}

/** Icon, name, value at the right and a chevron. The value goes under the name when both do not fit. */
export function SheetRow({ icon, label, value, onPress, disabled = false, first = false, accessibilityLabel, accessibilityValue }: {
  icon: SymbolName; label: string; value: string; onPress?: () => void; disabled?: boolean; first?: boolean; accessibilityLabel: string; accessibilityValue?: string;
}) {
  const { colors: C } = useBulsaLook();
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityValue={accessibilityValue ? { text: accessibilityValue } : undefined} accessibilityState={{ disabled }}
    disabled={disabled || !onPress} onPress={onPress && withInteractionSound(onPress)} style={({ pressed }) => [styles.row, !first && { borderTopWidth: 1, borderColor: C.track }, (pressed || disabled) && styles.dim]}>
    <BulsaSymbol name={icon} size={22} tintColor={C.accent} accessible={false} />
    <View style={styles.rowWords}>
      <Text style={[styles.rowLabel, { color: C.text }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: C.muted }]}>{value}</Text>
    </View>
    <BulsaSymbol name={Icons.chevron} size={20} tintColor={C.muted} accessible={false} style={styles.chevron} />
  </Pressable>;
}

/** The date as a row that opens the Android calendar. Platforms without it keep the typed MM-DD-YYYY field. */
export function SheetDateRow({ value, onChange, disabled = false }: { value: string; onChange: (value: string) => void; disabled?: boolean }) {
  const { colors: C } = useBulsaLook(), typing = Platform.OS !== 'android';
  // Follows midnight, so a form left open never calls yesterday "Today".
  const shown = friendlyDate(value, useCurrentDate());
  return <>
    <BudgetCalendar label={`Date, ${shown}`} value={value} onChange={onChange} disabled={disabled} renderTrigger={open => <SheetRow icon={Icons.calendar} label="Date" value={shown}
      accessibilityLabel={typing ? `Date, ${shown}` : `Date, ${shown}. Change date`} disabled={disabled} onPress={typing ? undefined : open} />} />
    {typing && <TextInput accessibilityLabel="Date (MM-DD-YYYY)" value={value} onChangeText={text => { typingSound(value, text); onChange(text); }} editable={!disabled} placeholder="MM-DD-YYYY" placeholderTextColor={C.muted}
      keyboardType="numbers-and-punctuation" style={[styles.typedDate, { borderColor: C.outline, color: C.text }]} />}
  </>;
}

/** One wallet to choose, with its money. note: why it differs from a usual wallet. */
export function SheetChoice({ tile, title, text, note, checked, disabled = false, first = false, onPress }: {
  tile: ReactNode; title: string; text: string; note?: string; checked: boolean; disabled?: boolean; first?: boolean; onPress: () => void;
}) {
  const { colors: C } = useBulsaLook();
  return <Pressable accessibilityRole="radio" accessibilityState={{ checked, disabled }} disabled={disabled} onPress={() => { interactionSound('open'); onPress(); }}
    style={({ pressed }) => [styles.choice, !first && { borderTopWidth: 1, borderColor: C.track }, pressed && styles.dim]}>
    {/* The words stay readable on a wallet that cannot be chosen: they say why. */}
    <View style={disabled && styles.off}>{tile}</View>
    <View style={styles.choiceWords}>
      <Text style={[styles.choiceTitle, { color: disabled ? C.muted : C.text }]}>{title}</Text>
      <View style={styles.choiceText}>
        <Text style={[styles.small, { color: C.muted }]}>{text}{note ? ' ·' : ''}</Text>
        {!!note && <Text style={[styles.small, { color: C.muted }]}>{note}</Text>}
      </View>
    </View>
    {checked && <BulsaSymbol name={Icons.select} size={24} tintColor={C.accent} accessible={false} />}
  </Pressable>;
}

export type BeforeAfterRow = { label: string; before: string; after: string };
/** Money before and after a record, in two columns. Without room for whole amounts, each new amount follows the old one. */
export function BeforeAfter({ rows, children }: { rows: BeforeAfterRow[]; children?: ReactNode }) {
  const { colors: C } = useBulsaLook(), { width, fontScale } = useResponsive();
  const amount = Math.max(...['Before', ...rows.flatMap(row => [row.before, row.after])].map(text => estimateTextWidth(text, 15, fontScale, true)));
  const columns = popupContentWidth(width) - 36 >= estimateTextWidth(longestWord(rows.map(row => row.label)), 16, fontScale) + 2 * amount + 24;
  const cell = (text: string, style: object) => <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.cell, { width: amount }, style]}>{text}</Text>;
  return <View style={[styles.table, { backgroundColor: C.soft }]}>
    {columns && rows.length > 0 && <View accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={styles.tableRow}>
      <View style={styles.fill} />{cell('Before', { fontSize: 14, color: C.muted })}{cell('After', { fontSize: 14, color: C.muted })}
    </View>}
    {rows.map((row, at) => columns ? <View key={at} accessible accessibilityLabel={`${row.label}, ${row.before} to ${row.after}`} style={styles.tableRow}>
      <Text style={[styles.tableLabel, styles.fill, { color: C.text }]}>{row.label}</Text>
      {cell(row.before, { color: C.muted })}
      {cell(row.after, { fontWeight: '600', color: C.text })}
    </View> : <View key={at} style={styles.wrapRow}>
      <Text style={[styles.tableLabel, { color: C.text }]}>{row.label}</Text>
      <ChangeAmounts before={row.before} after={row.after} />
    </View>)}
    {children}
  </View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  dim: { opacity: 0.65 },
  off: { opacity: 0.5 },
  small: { fontSize: 14, lineHeight: 20 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { flex: 1, minWidth: 0 },
  sheet: { flex: 1, borderTopLeftRadius: SHAPE.sheet, borderTopRightRadius: SHAPE.sheet, overflow: 'hidden' },
  header: { paddingTop: 16, paddingBottom: 8, width: '100%', maxWidth: 600, alignSelf: 'center' },
  content: { paddingTop: 8, paddingBottom: 24, gap: 16, width: '100%', maxWidth: 600, alignSelf: 'center' },
  footer: { paddingTop: 12, paddingBottom: 16, gap: 10, width: '100%', maxWidth: 600, alignSelf: 'center' },
  // The border is always there, so touching the field never moves its text.
  amount: { borderRadius: SHAPE.card, borderWidth: 2, paddingVertical: 12, paddingHorizontal: 16, gap: 2 },
  // Room for the plus at the right.
  amountRow: { flexDirection: 'row', alignItems: 'center', marginRight: 52 },
  peso: { includeFontPadding: false, textAlignVertical: 'center' },
  plus: { position: 'absolute', right: 10, top: 28, width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  amountInput: { flex: 1, minWidth: 0, paddingVertical: 0, paddingHorizontal: 0, textAlignVertical: 'center', fontVariant: ['tabular-nums', 'lining-nums'] },
  field: { borderRadius: SHAPE.card, borderWidth: 2, paddingTop: 10, paddingBottom: 4, paddingHorizontal: 16 },
  fieldInput: { minHeight: 48, marginTop: -6, paddingVertical: 8, paddingHorizontal: 0, fontSize: 18, fontWeight: '600' },
  rows: { borderRadius: SHAPE.card, paddingHorizontal: 18 },
  row: { minHeight: 54, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowWords: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 },
  rowLabel: { fontSize: 16, lineHeight: 22, fontWeight: '500' },
  rowValue: { marginLeft: 'auto', flexShrink: 1, textAlign: 'right', fontSize: 16, lineHeight: 22 },
  chevron: { marginRight: -6 },
  typedDate: { minHeight: 48, marginBottom: 12, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, fontSize: 16 },
  choice: { minHeight: 64, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  choiceWords: { flex: 1, minWidth: 0, gap: 1 },
  choiceTitle: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  choiceText: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 4 },
  table: { borderRadius: SHAPE.card, paddingVertical: 10, paddingHorizontal: 18 },
  tableRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 2, paddingVertical: 8 },
  tableLabel: { fontSize: 16, lineHeight: 22, fontWeight: '500' },
  cell: { textAlign: 'right', fontSize: 15, lineHeight: 22, fontVariant: ['tabular-nums'] },
});
