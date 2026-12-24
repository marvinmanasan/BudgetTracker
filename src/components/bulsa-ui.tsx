// Shared redesign building blocks (2026-12 UI/UX refresh). Every screen uses these so chips,
// choices, amounts and rows look and behave the same, and all adapt to the phone width and the
// phone font setting through useResponsive / measured widths (see docs/architecture.md).
import { useState, type ReactNode } from 'react';
import { Platform, Pressable, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { BulsaSymbol } from './bulsa-symbol';
import { BudgetCalendar } from './budget-calendar';
import { displayText } from '../constants/type';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useCurrentDate } from '../hooks/use-current-date';
import { useResponsive } from '../hooks/use-responsive';
import { columnWidth, estimateTextWidth, fitColumns } from '../lib/responsive';
import { displayDate } from '../lib/display-date';
import { localDate } from '../lib/validation';
import { formatCentavos } from '../lib/money';
import type { SymbolName } from '../lib/category-icons';
import { SegmentHighlight } from './motion-views';
import { feedback, interactionSound, typingSound } from '../services/feedback';

export type { SymbolName };
const sym = (ios: string, android: string): SymbolName => ({ ios, android, web: android });
export const Icons = {
  check: sym('checkmark', 'check'),
  plus: sym('plus', 'add'),
  minus: sym('minus', 'remove'),
  equals: sym('equal', 'drag_handle'),
  calendar: sym('calendar', 'calendar_month'),
  note: sym('note.text', 'edit_note'),
  swap: sym('arrow.up.arrow.down', 'swap_vert'),
  search: sym('magnifyingglass', 'search'),
  close: sym('xmark', 'close'),
  filter: sym('line.3.horizontal.decrease', 'tune'),
  trash: sym('trash', 'delete'),
  info: sym('info.circle', 'info'),
  chevron: sym('chevron.right', 'chevron_right'),
  wallet: sym('wallet.pass', 'account_balance_wallet'),
  cash: sym('banknote', 'payments'),
  repeat: sym('repeat', 'repeat'),
  savings: sym('banknote', 'savings'),
  history: sym('clock.arrow.circlepath', 'history'),
  category: sym('square.grid.2x2', 'category'),
  expense: sym('arrow.up.right', 'arrow_upward'),
  income: sym('arrow.down.left', 'arrow_downward'),
  transfer: sym('arrow.left.arrow.right', 'swap_horiz'),
  edit: sym('pencil', 'edit'),
  select: sym('checkmark.circle', 'check_circle'),
  target: sym('target', 'flag'),
  pie: sym('chart.pie', 'pie_chart'),
  scale: sym('scalemass', 'balance'),
  list: sym('list.bullet', 'format_list_bulleted'),
  hide: sym('eye.slash', 'visibility_off'),
  show: sym('eye', 'visibility'),
  down: sym('arrow.down', 'arrow_downward'),
  up: sym('arrow.up', 'arrow_upward'),
  arrow: sym('arrow.right', 'arrow_forward'),
};

/** Wallet icon by id, as on the Wallets tab: Cash a bill, the preset e-wallets a phone, the preset banks a bank. */
export function walletIdIcon(id: string | undefined): SymbolName {
  if (id === 'wallet-cash') return Icons.cash;
  if (id === 'wallet-gcash' || id === 'wallet-maya') return { ios: 'iphone', android: 'smartphone', web: 'smartphone' };
  if (id === 'wallet-gotyme' || id === 'wallet-maribank') return { ios: 'building.columns', android: 'account_balance', web: 'account_balance' };
  return Icons.wallet;
}

/** Wallet icon: banknotes for Cash, a wallet for everything else. */
export function walletIcon(name: string | undefined): SymbolName {
  return name?.trim().toLowerCase() === 'cash' ? Icons.cash : Icons.wallet;
}

/**
 * Dark Total Budget card used on Overview and Wallets: the original card's size and padding (20),
 * 36/700 amount on one line, a caption, plus the redesign's wallet icon top-right. `action` sits
 * beside the amount (e.g. Wallets' Adjust chip); `accessory` replaces the icon (e.g. an info button).
 */
export function TotalBudgetCard({ amountCentavos, caption, action, accessory }: { amountCentavos: number; caption: string; action?: ReactNode; accessory?: ReactNode }) {
  const { colors: C } = useBulsaTheme();
  const { width, fontScale } = useResponsive();
  // Large text or a very narrow phone: the action (Wallets' Adjust) goes under the amount so the
  // amount keeps its size instead of shrinking beside it.
  const stackAction = !!action && (fontScale > 1.3 || width < 340);
  // The icon / accessory is pinned top-right so it never makes the "Total Budget" row taller than its
  // text: the label sits close to the amount, as on the original card.
  return <View style={{ backgroundColor: C.summary, borderRadius: 20, padding: 20, gap: 8 }}>
    <Text style={{ paddingRight: 52, color: C.summaryMuted, fontSize: 14, lineHeight: 21 }}>Total Budget</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ flexGrow: 1, flexShrink: stackAction ? 0 : 1, width: stackAction ? '100%' : undefined, color: C.onSummary, ...displayText(C, 36, 44) }}>{formatCentavos(amountCentavos)}</Text>
      {action}
    </View>
    <Text style={{ color: C.summaryMuted, fontSize: 14, lineHeight: 21 }}>{caption}</Text>
    {/* Drawn last so the info button stays tappable above the amount row. */}
    <View style={{ position: 'absolute', top: 12, right: 12 }}>
      {accessory ?? <View style={{ width: 36, height: 36, margin: 4, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}>
        <BulsaSymbol name={Icons.wallet} size={20} tintColor={C.onSummary} accessible={false} />
      </View>}
    </View>
  </View>;
}

/**
 * "before → after" money change. Each part is its own Text inside a wrapping row, so layout
 * (not the font) decides line breaks: on a narrow phone or large font the new value moves under
 * the old one instead of being clipped. Nested Text was clipped on phones with their own system
 * font (Oppo A16), because Android measured it narrower than it drew.
 */
export function ChangeAmounts({ before, after, afterColor, fontSize = 15, align = 'end' }: { before: string; after: string; afterColor?: string; fontSize?: number; align?: 'start' | 'end' }) {
  const { colors: C } = useBulsaTheme();
  const text = { fontSize, lineHeight: Math.round(fontSize * 1.47), color: C.text };
  return <View accessible accessibilityLabel={`${before} to ${after}`}
    style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: align === 'end' ? 'flex-end' : 'flex-start', columnGap: 6, flexShrink: 1, maxWidth: '100%', marginLeft: align === 'end' ? 'auto' : 0 }}>
    <Text style={[text, { color: C.muted }]}>{before}</Text>
    <BulsaSymbol name={Icons.arrow} size={Math.round(fontSize * 1.05)} tintColor={C.muted} accessible={false} />
    <Text style={[text, { fontWeight: '700', color: afterColor ?? C.text }]}>{after}</Text>
  </View>;
}

/** Small square tile holding an accent icon (rows, wallet cards). */
export function IconTile({ icon, size = 40, tone }: { icon: SymbolName; size?: number; tone?: 'income' | 'warning' }) {
  const { colors: C } = useBulsaTheme();
  const { fontScale } = useResponsive();
  const box = Math.ceil(size * Math.min(1.5, fontScale));
  return <View style={{ width: box, height: box, borderRadius: Math.round(box * 0.3), backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' }}>
    <BulsaSymbol name={icon} size={Math.round(size * 0.5)} tintColor={tone ? C[tone] : C.accent} accessible={false} />
  </View>;
}

export type ChipKind = 'choice' | 'value' | 'add';
/**
 * The three chip kinds (see the shared design rules):
 * choice = pick one of several (white, selected = tan + 2px accent + check);
 * value = shows a current value you can tap to change (soft fill + icon);
 * add = reveals something optional (dashed border, accent text, plus icon).
 * `stacked` puts the icon above the label (used in equal-width category grids).
 */
export function Chip({ kind = 'choice', label, icon, selected = false, onPress, disabled = false, stacked = false, trailingClose = false, accessibilityLabel, style }: {
  kind?: ChipKind; label: string; icon?: SymbolName; selected?: boolean; onPress?: () => void; disabled?: boolean; stacked?: boolean;
  trailingClose?: boolean; accessibilityLabel?: string; style?: StyleProp<ViewStyle>;
}) {
  const { colors: C } = useBulsaTheme();
  const isChoice = kind === 'choice';
  const on = isChoice && selected;
  const leading = kind === 'add' ? Icons.plus : icon;
  const border = kind === 'value' ? { borderWidth: 0 } : on ? { borderWidth: 2, borderColor: C.accent } : kind === 'add' ? { borderWidth: 1, borderColor: C.outline, borderStyle: 'dashed' as const } : { borderWidth: 1, borderColor: C.track };
  // 1px less padding when the border is 2px so selecting never changes the chip's size.
  const pad = stacked ? (on ? 5 : 6) : (on ? 13 : kind === 'value' ? 14 : 13);
  const labelNode = <Text numberOfLines={2} style={{ fontSize: 16, lineHeight: 22, fontWeight: on || kind === 'add' ? '600' : '500', color: kind === 'add' ? C.accent : C.text, textAlign: stacked ? 'center' : 'left', flexShrink: 1 }}>{label}</Text>;
  const check = on ? <BulsaSymbol name={Icons.check} size={16} tintColor={C.accent} accessible={false} /> : null;
  return <Pressable
    accessibilityRole={isChoice ? 'radio' : 'button'}
    accessibilityState={isChoice ? { checked: on, disabled } : { disabled }}
    accessibilityLabel={accessibilityLabel ?? label}
    disabled={disabled || !onPress}
    hitSlop={2}
    onPress={onPress && (() => { interactionSound('tap'); onPress(); })}
    style={({ pressed }) => [{
      minHeight: stacked ? 64 : 44, paddingHorizontal: pad, paddingVertical: stacked ? pad : 6, borderRadius: 14,
      flexDirection: stacked ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', gap: stacked ? 4 : 6,
      backgroundColor: on ? C.selected : kind === 'value' ? C.soft : kind === 'add' ? 'transparent' : C.surface,
      opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
    }, border, style]}>
    {stacked ? <>
      {leading && <BulsaSymbol name={leading} size={20} tintColor={C.accent} accessible={false} />}
      {/* The check sits before the label, and wraps above it when a narrow chip has no room, so the label never splits. */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 4, maxWidth: '100%' }}>{check}{labelNode}</View>
    </> : <>
      {check ?? (leading && <BulsaSymbol name={leading} size={18} tintColor={C.accent} accessible={false} />)}
      {labelNode}
      {trailingClose && <BulsaSymbol name={Icons.close} size={16} tintColor={C.accent} accessible={false} />}
    </>}
  </Pressable>;
}

/**
 * Equal-width grid that adapts: measures its own width and uses the most columns (up to `max`)
 * where each item is at least `minItemWidth` (grown with the font setting). Children are laid
 * out in order; each gets the same width, so chips in a group are uniform.
 */
export function ChipGrid({ children, max = 3, minItemWidth = 96, gap = 8 }: { children: ReactNode[]; max?: number; minItemWidth?: number; gap?: number }) {
  const { contentWidth, fontScale } = useResponsive();
  const [measured, setMeasured] = useState(0);
  const available = measured || contentWidth;
  const columns = fitColumns({ available, gap, minItemWidth: minItemWidth * Math.max(1, fontScale), max });
  const width = columnWidth(available, gap, columns);
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }} onLayout={({ nativeEvent }) => {
    const next = Math.floor(nativeEvent.layout.width);
    setMeasured(previous => (previous === next ? previous : next));
  }}>
    {children.filter(Boolean).map((child, index) => <View key={index} style={{ width }}>{child}</View>)}
  </View>;
}

export type Segment<T extends string> = { value: T; label: string; icon?: SymbolName };
/**
 * Segmented choice (Add / Subtract / Set exact, Expense / Income, Daily…Custom). Solid accent
 * marks the active segment. All segments sit in one row when the longest label fits, otherwise
 * they wrap into a grid (2×2 for four) so nothing scrolls off-screen.
 */
export function SegmentedControl<T extends string>({ label, options, value, onChange, disabled = false }: {
  label: string; options: Segment<T>[]; value: T; onChange: (value: T) => void; disabled?: boolean;
}) {
  const { colors: C } = useBulsaTheme();
  const { contentWidth, fontScale } = useResponsive();
  const [measured, setMeasured] = useState(0);
  const [measuredHeight, setMeasuredHeight] = useState(0);
  const row = (measured || contentWidth) - 8;
  // Layouts tried in order, so the switch stays one tidy row whenever possible:
  // 1. one row, icon beside label; 2. one row, icon above label (narrower); 3. a grid (2×2 for four).
  const longestLabel = options.reduce((max, option) => Math.max(max, estimateTextWidth(option.label, 16, fontScale, true)), 0);
  const hasIcons = options.some(option => option.icon);
  const iconWidth = hasIcons ? Math.ceil(18 * Math.max(1, fontScale)) + 6 : 0;
  const oneRow = columnWidth(row, 4, options.length);
  const inline = oneRow >= longestLabel + iconWidth + 16;
  const stacked = !inline && hasIcons && oneRow >= longestLabel + 12;
  const fit = inline || stacked ? options.length : fitColumns({ available: row, gap: 4, minItemWidth: longestLabel + iconWidth + 16, max: options.length });
  const columns = fit >= options.length ? options.length : Math.max(1, Math.min(fit, Math.ceil(options.length / 2)));
  const width = columnWidth(row, 4, columns);
  // Once measured, one highlight slides behind the segments. Until then the active segment is filled itself.
  const activeIndex = options.findIndex(option => option.value === value);
  const rows = Math.ceil(options.length / columns);
  const rowHeight = (measuredHeight - 8 - 4 * (rows - 1)) / rows;
  const slides = measured > 0 && rowHeight > 0 && activeIndex >= 0;
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} onLayout={({ nativeEvent }) => {
    const next = Math.floor(nativeEvent.layout.width), height = nativeEvent.layout.height;
    setMeasured(previous => (previous === next ? previous : next));
    setMeasuredHeight(previous => (previous === height ? previous : height));
  }} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, padding: 4, borderRadius: 16, backgroundColor: C.soft }}>
    {slides && <SegmentHighlight key={`${columns}-${width}`} color={C.accent} radius={12} width={width} height={rowHeight}
      x={4 + (activeIndex % columns) * (width + 4)} y={4 + Math.floor(activeIndex / columns) * (rowHeight + 4)} />}
    {options.map(option => {
      const active = option.value === value;
      return <Pressable key={option.value} accessibilityRole="radio" accessibilityLabel={option.label} accessibilityState={{ checked: active, disabled }}
        disabled={disabled} onPress={() => { if (!active) feedback('selection'); onChange(option.value); }}
        style={({ pressed }) => ({ width, minHeight: stacked ? 56 : 48, paddingHorizontal: stacked ? 4 : 8, paddingVertical: stacked ? 6 : 8, borderRadius: 12, flexDirection: stacked ? 'column' : 'row', gap: stacked ? 2 : 6, alignItems: 'center', justifyContent: 'center', backgroundColor: active && !slides ? C.accent : 'transparent', opacity: pressed ? 0.75 : 1 })}>
        {option.icon && <BulsaSymbol name={option.icon} size={18} tintColor={active ? C.onAccent : C.accent} accessible={false} />}
        <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '600', color: active ? C.onAccent : C.text, flexShrink: 1 }}>{option.label}</Text>
      </Pressable>;
    })}
  </View>;
}

/** Big money input: small label, large ₱ amount. The amount shrinks to one line on narrow phones. */
export function AmountCard({ label, value, onChangeText, inputRef, editable = true, emphasis = false, tone, footer, issue, autoFocus, ...props }: {
  label: string; value: string; onChangeText: (value: string) => void; inputRef?: React.Ref<React.ComponentRef<typeof TextInput>>; editable?: boolean;
  emphasis?: boolean; tone?: 'income' | 'warning'; footer?: ReactNode; issue?: string;
} & Pick<TextInputProps, 'autoFocus' | 'onSubmitEditing' | 'returnKeyType' | 'placeholder' | 'keyboardType'>) {
  const { colors: C } = useBulsaTheme();
  const [focused, setFocused] = useState(false);
  const accent = tone ? C[tone] : C.text;
  return <View style={{ backgroundColor: C.surface, borderRadius: 20, padding: 18, gap: 4, borderWidth: emphasis ? 2 : 1, borderColor: emphasis || focused ? (tone ? C[tone] : C.accent) : C.track }}>
    <Text style={{ fontSize: 14, lineHeight: 21, color: C.muted }}>{label}</Text>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Text accessible={false} style={{ ...displayText(C, 36), color: tone ? C[tone] : C.accent }}>₱</Text>
      <TextInput ref={inputRef} accessibilityLabel={label} value={value} onChangeText={text => { typingSound(value, text); onChangeText(text); }} editable={editable} autoFocus={autoFocus}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        keyboardType="decimal-pad" placeholder={props.placeholder ?? '0.00'} placeholderTextColor={C.muted} {...props}
        style={{ flex: 1, minWidth: 0, ...displayText(C, 36), color: accent, paddingVertical: 4 }} />
    </View>
    {!!issue && <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, lineHeight: 21, color: C.warning }}>{issue}</Text>}
    {footer}
  </View>;
}

/** One-line row: icon tile, title, value on the right, chevron. Wraps value under title when tight. */
export function ListRow({ icon, title, subtitle, value, onPress, accessibilityLabel, disabled = false, last = false, tone }: {
  icon?: SymbolName; title: string; subtitle?: string; value?: string; onPress?: () => void; accessibilityLabel?: string; disabled?: boolean; last?: boolean; tone?: 'income' | 'warning';
}) {
  const { colors: C } = useBulsaTheme();
  const { compact, fontScale } = useResponsive();
  const stack = compact && fontScale > 1.15;
  return <Pressable accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={accessibilityLabel ?? [title, subtitle, value].filter(Boolean).join(', ')}
    disabled={disabled || !onPress} onPress={onPress && (() => { interactionSound('tap'); onPress(); })}
    style={({ pressed }) => ({ minHeight: 56, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: last ? 0 : 1, borderColor: C.track, opacity: disabled ? 0.45 : pressed ? 0.75 : 1 })}>
    {icon && <IconTile icon={icon} tone={tone} />}
    <View style={{ flex: 1, minWidth: 0, flexDirection: stack ? 'column' : 'row', alignItems: stack ? 'flex-start' : 'center', gap: stack ? 2 : 8 }}>
      {subtitle ? <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontSize: 16, lineHeight: 24, fontWeight: '600', color: C.text }}>{title}</Text>
        <Text style={{ fontSize: 14, lineHeight: 21, color: C.muted }}>{subtitle}</Text>
      </View> : <Text style={{ flexShrink: 1, fontSize: 16, lineHeight: 24, fontWeight: '600', color: C.text }}>{title}</Text>}
      {!!value && <Text style={{ marginLeft: stack ? 0 : 'auto', flexShrink: 1, textAlign: stack ? 'left' : 'right', fontSize: 14, lineHeight: 21, color: tone ? C[tone] : C.muted }}>{value}</Text>}
    </View>
    {onPress && <BulsaSymbol name={Icons.chevron} size={20} tintColor={C.muted} accessible={false} />}
  </Pressable>;
}

/** The one short hint a screen may have, with an info icon. */
export function InfoHint({ text }: { text: string }) {
  const { colors: C } = useBulsaTheme();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
    <BulsaSymbol name={Icons.info} size={18} tintColor={C.muted} accessible={false} />
    <Text style={{ flex: 1, fontSize: 14, lineHeight: 21, color: C.muted }}>{text}</Text>
  </View>;
}

/** Short label for a MM-DD-YYYY date: "Today", "Dec 10", or "Dec 10, 2025" for another year. */
export function friendlyDate(display: string, today = localDate()) {
  if (display === displayDate(today)) return 'Today';
  const [m, d, y] = display.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (!(m >= 1 && m <= 12 && d)) return display;
  return y && y !== Number(today.slice(0, 4)) ? `${months[m - 1]} ${d}, ${y}` : `${months[m - 1]} ${d}`;
}

/**
 * Date as a value chip ("Today" / "Dec 10") that opens the Android calendar. Platforms without the
 * calendar (web preview) keep the typed MM-DD-YYYY field. Errors show under it.
 */
export function DateChip({ label, value, onChange, disabled = false, issue, prefix }: {
  label: string; value: string; onChange: (value: string) => void; disabled?: boolean; issue?: string; prefix?: string;
}) {
  const { colors: C } = useBulsaTheme();
  const typing = Platform.OS !== 'android';
  // Follows midnight, so a form left open never calls yesterday "Today".
  const today = useCurrentDate();
  const shown = `${prefix ? `${prefix} · ` : ''}${friendlyDate(value, today)}`;
  return <View style={{ gap: 6 }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
      <BudgetCalendar label={`${label}, ${shown}`} value={value} onChange={onChange} disabled={disabled}
        renderTrigger={open => <Chip kind="value" icon={Icons.calendar} label={shown} accessibilityLabel={typing ? `${label}, ${shown}` : `${label}, ${shown}. Change date`} onPress={typing ? undefined : open} disabled={disabled} />} />
    </View>
    {typing && <TextInput accessibilityLabel={`${label} (MM-DD-YYYY)`} value={value} onChangeText={text => { typingSound(value, text); onChange(text); }} editable={!disabled} placeholder="MM-DD-YYYY" placeholderTextColor={C.muted}
      keyboardType="numbers-and-punctuation" style={{ borderWidth: 1, borderColor: C.track, borderRadius: 12, paddingHorizontal: 12, minHeight: 48, fontSize: 16, color: C.text, backgroundColor: C.surface }} />}
    {!!issue && <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, lineHeight: 21, color: C.warning }}>{issue}</Text>}
  </View>;
}
