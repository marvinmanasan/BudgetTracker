import { useState, type ReactNode } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useMonthlyLimit } from '../hooks/use-monthly-limit';
import { formatCentavos, spendingLimitProgressPercent, spendingLimitStatus } from '../lib/money';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { BulsaButton } from './bulsa-button';
import { BulsaSymbol } from './bulsa-symbol';
import { Chip, Icons, type SymbolName } from './bulsa-ui';
import { useUI } from './bulsa-form';
import { useResponsive } from '../hooks/use-responsive';

export function SpendingProgress({ spent, limit }: { spent: number; limit: number }) {
  const { colors } = useBulsaTheme();
  const percent = spendingLimitProgressPercent(spent, limit);
  const progressStatus = spendingLimitStatus(limit - spent);
  return <View accessible accessibilityRole="progressbar"
    accessibilityLabel={`Spending limit progress. ${formatCentavos(spent)} spent of ${formatCentavos(limit)}. ${progressStatus}.`}
    accessibilityValue={{ min: 0, max: 100, now: percent }}
    style={{ height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.track }}>
    <View accessible={false} style={{ height: '100%', width: `${percent}%`, borderRadius: 4, backgroundColor: spent > limit ? colors.warning : colors.accent }} />
  </View>;
}

/**
 * Soft secondary button shared by the Budgets screens (redesign rule 1): soft fill, 1px accent
 * border, accent text and an optional leading icon. `small` is the compact Edit pill on cards.
 */
export function SoftButton({ title, icon, onPress, disabled = false, small = false, accessibilityLabel, expanded, style }: {
  title: string; icon?: SymbolName; onPress: () => void; disabled?: boolean; small?: boolean; accessibilityLabel?: string; expanded?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { colors: C } = useBulsaTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title}
    accessibilityState={expanded === undefined ? { disabled } : { disabled, expanded }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [{
      minHeight: small ? 44 : 48, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: C.accent, backgroundColor: C.soft,
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
    }, style]}>
    {icon && <BulsaSymbol name={icon} size={18} tintColor={C.accent} accessible={false} />}
    <Text style={{ flexShrink: 1, color: C.accent, fontSize: small ? 14 : 16, lineHeight: small ? 20 : 24, fontWeight: '600', textAlign: 'center' }}>{title}</Text>
  </Pressable>;
}

// compact: one tappable summary for Overview (unchanged by the redesign). Otherwise: the Budgets
// month line — a card with the month picker (`picker`), one status line, and a Set / Edit chip.
// hideSetup drops the first-time "Set" chip when another setup action is already on screen.
export function MonthlyLimitNotice({ month, spent, compact = false, hideSetup = false, picker }: { month: string; spent: number; compact?: boolean; hideSetup?: boolean; picker?: ReactNode }) {
  const [summaryHeight, setSummaryHeight] = useState(0);
  const { fontScale, compact: narrow } = useResponsive();
  const stackAction = fontScale > 1.3 || (narrow && fontScale > 1.15);
  const router = useRouter();
  const ui = useUI();
  const { colors: C } = useBulsaTheme();
  const { value, loading, error, reload, resolvedMonth } = useMonthlyLimit(month);
  if (compact) return <View style={ui.card}>
    {loading ? <Text style={ui.caption}>Reading monthly limit…</Text> : error ? <><Text style={ui.error}>{error}</Text><BulsaButton secondary title="Try Again" onPress={() => void reload()} /></> : <Pressable
      accessibilityRole="button"
      accessibilityLabel={value === null ? 'No Monthly Limit Set. Open Budgets.' : `Monthly Spending Limit ${formatCentavos(value)}. ${spendingLimitStatus(value - spent)}. Open Budgets.`}
      onPress={() => router.push('/budgets')} style={{ minHeight: 48, justifyContent: 'center', gap: 6 }}>
      <Text style={ui.caption}>{value === null ? 'No Monthly Limit Set' : `Monthly Spending Limit ${formatCentavos(value)}`}</Text>
      <Text style={ui.heading}>{value === null ? 'View Budgets ›' : `${spendingLimitStatus(value - spent)}`}</Text>
    </Pressable>}
    {!loading && !error && value !== null && <SpendingProgress spent={spent} limit={value} />}
  </View>;
  // Only a new month shows "Reading…"; a refresh of the same month keeps the current figures.
  // Keep the last height while reading so the card does not jump.
  const reading = loading && resolvedMonth !== month;
  const line = value === null ? `No monthly limit · ${formatCentavos(spent)} spent`
    : `${value > spent ? `${formatCentavos(value - spent)} left` : spendingLimitStatus(value - spent)} · ${formatCentavos(spent)} spent of ${formatCentavos(value)}`;
  const action = reading || error ? null : value === null
    ? (hideSetup ? null : <Chip kind="add" label="Set" accessibilityLabel="Set a monthly limit" onPress={() => router.push('/spending-limit')} />)
    : <Chip kind="value" icon={Icons.edit} label="Edit" accessibilityLabel="Edit monthly limit" onPress={() => router.push({ pathname: '/monthly-limit', params: { month } })} />;
  return <View onLayout={event => { if (!reading) setSummaryHeight(event.nativeEvent.layout.height); }} accessibilityState={{ busy: loading }}
    style={{ backgroundColor: C.surface, borderRadius: 20, paddingVertical: 8, paddingLeft: 6, paddingRight: 14, paddingBottom: 12, gap: 8, minHeight: reading ? summaryHeight || undefined : undefined }}>
    {/* With large text the Set / Edit chip goes below, so the month name keeps the full width. */}
    <View style={{ flexDirection: stackAction ? 'column' : 'row', alignItems: stackAction ? 'flex-start' : 'center', gap: 8 }}>
      <View style={{ flexGrow: 1, flexShrink: 1, minWidth: 0, alignSelf: 'stretch' }}>
        {picker}
        <View style={{ paddingLeft: 12 }}>
          {reading ? <Text style={ui.caption}>Reading monthly limit…</Text>
            : error ? <Text style={ui.error}>{error}</Text>
            : <Text accessibilityLiveRegion="polite" style={[ui.caption, { fontVariant: ['tabular-nums'] }]}>{line}</Text>}
        </View>
      </View>
      {action && <View style={{ paddingLeft: stackAction ? 12 : 0 }}>{action}</View>}
    </View>
    {!!error && !reading && <View style={{ paddingLeft: 12 }}><BulsaButton secondary title="Try Again" onPress={() => void reload()} /></View>}
    {!reading && !error && value !== null && <View style={{ paddingLeft: 12 }}><SpendingProgress spent={spent} limit={value} /></View>}
  </View>;
}
