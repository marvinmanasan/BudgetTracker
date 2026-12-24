import { withInteractionSound } from '../services/feedback';
import { useState, type ReactNode } from 'react';
import { useSafeRouter } from '../hooks/use-safe-router';
import { Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useMonthlyLimit } from '../hooks/use-monthly-limit';
import { formatCentavos, percentLabel, spendingLimitProgressPercent, spendingLimitStatus } from '../lib/money';
import { monthName } from '../lib/display-date';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { BulsaButton } from './bulsa-button';
import { BulsaSymbol } from './bulsa-symbol';
import { Chip, Icons, type SymbolName } from './bulsa-ui';
import { useUI } from './bulsa-form';
import { ProgressFill } from './motion-views';
import { useCurrentDate } from '../hooks/use-current-date';
import { useResponsive } from '../hooks/use-responsive';

export function SpendingProgress({ spent, limit }: { spent: number; limit: number }) {
  const { colors } = useBulsaTheme();
  const percent = spendingLimitProgressPercent(spent, limit);
  const progressStatus = spendingLimitStatus(limit - spent);
  return <View accessible accessibilityRole="progressbar"
    accessibilityLabel={`Spending limit progress. ${formatCentavos(spent)} spent of ${formatCentavos(limit)}. ${progressStatus}.`}
    accessibilityValue={{ min: 0, max: 100, now: percent }}
    style={{ height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.track }}>
    <ProgressFill ratio={percent / 100} height={8} color={spent > limit ? colors.warning : colors.accent} />
  </View>;
}

/** The line under a spending bar: "₱8,774.50 spent of ₱10,000.00" and the share used at the right. */
export function SpentLine({ spent, limit }: { spent: number; limit: number }) {
  const ui = useUI();
  const { colors: C } = useBulsaTheme();
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 12 }}>
    <Text style={[ui.caption, { flexShrink: 1 }]}>{formatCentavos(spent)} spent of {formatCentavos(limit)}</Text>
    <Text style={[ui.caption, { marginLeft: 'auto', fontWeight: '600', color: spent > limit ? C.warning : C.text }]}>{percentLabel(spent, limit)}</Text>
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
    accessibilityState={expanded === undefined ? { disabled } : { disabled, expanded }} disabled={disabled} onPress={withInteractionSound(onPress)}
    style={({ pressed }) => [{
      minHeight: 48, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: C.accent, backgroundColor: C.soft,
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
    }, style]}>
    {icon && <BulsaSymbol name={icon} size={18} tintColor={C.accent} accessible={false} />}
    <Text style={{ flexShrink: 1, color: C.accent, fontSize: small ? 14 : 16, lineHeight: small ? 20 : 24, fontWeight: '600', textAlign: 'center' }}>{title}</Text>
  </Pressable>;
}

/**
 * Small accent text link with a trailing chevron ("Budgets ›", "Savings ›") used on the Overview
 * cards in place of full-width buttons. 48 dp tall so it stays an easy tap target.
 */
export function TextLink({ title, onPress, accessibilityLabel }: { title: string; onPress: () => void; accessibilityLabel?: string }) {
  const { colors: C } = useBulsaTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} onPress={withInteractionSound(onPress)}
    style={({ pressed }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 2, paddingLeft: 8, opacity: pressed ? 0.75 : 1 })}>
    <Text style={{ color: C.accent, fontSize: 16, lineHeight: 24, fontWeight: '600' }}>{title}</Text>
    <BulsaSymbol name={Icons.chevron} size={20} tintColor={C.accent} accessible={false} />
  </Pressable>;
}

// compact: the Overview card, styled like the Budgets status card (pill, big remaining figure, bar,
// "spent of") with a "Budgets ›" link. Otherwise: the Budgets
// month line — a card with the month picker (`picker`), one status line, and a Set / Edit chip.
// hideSetup drops the first-time "Set" chip when another setup action is already on screen.
export function MonthlyLimitNotice({ month, spent, compact = false, hideSetup = false, picker }: { month: string; spent: number; compact?: boolean; hideSetup?: boolean; picker?: ReactNode }) {
  const [summaryHeight, setSummaryHeight] = useState(0);
  const { fontScale, compact: narrow } = useResponsive();
  const stackAction = fontScale > 1.3 || (narrow && fontScale > 1.15);
  const router = useSafeRouter();
  const ui = useUI();
  const { colors: C } = useBulsaTheme();
  const today = useCurrentDate();
  const { value, loading, error, reload, resolvedMonth } = useMonthlyLimit(month);
  if (compact) {
    const ready = !loading && !error;
    const remaining = value === null ? 0 : value - spent;
    const status = value === null ? '' : spendingLimitStatus(remaining);
    // The pill mirrors the Budgets CadencePill (kept local: budget-period-card imports this file).
    return <View accessibilityLabel="Monthly limit" style={[ui.card, { gap: 14 }]}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 16, backgroundColor: C.soft, flexShrink: 1 }}>
          <BulsaSymbol name={Icons.repeat} size={16} tintColor={C.accent} accessible={false} />
          <Text style={{ flexShrink: 1, fontSize: 14, lineHeight: 20, fontWeight: '500', color: C.text }}>Monthly · {monthName(month).replace(` ${today.slice(0, 4)}`, '')}</Text>
        </View>
        <TextLink title="Budgets" onPress={() => router.push('/budgets')}
          accessibilityLabel={!ready ? 'Open Budgets' : value === null ? 'No Monthly Limit Set. Open Budgets.' : `Monthly Spending Limit ${formatCentavos(value)}. ${status}. Open Budgets.`} />
      </View>
      {loading ? <Text style={ui.caption}>Reading monthly limit…</Text>
        : error ? <><Text style={ui.error}>{error}</Text><BulsaButton secondary title="Try Again" onPress={() => void reload()} /></>
        : value === null ? <View style={{ gap: 2 }}>
          <Text style={[ui.heading, { color: C.text }]}>No monthly limit</Text>
          <Text style={ui.caption}>{formatCentavos(spent)} spent</Text>
        </View>
        : <>
          <View accessible accessibilityLabel={status} accessibilityLiveRegion="polite" style={{ gap: 2 }}>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}
              style={{ fontSize: 36, lineHeight: 44, fontWeight: '700', color: remaining < 0 ? C.warning : C.text }}>{formatCentavos(Math.abs(remaining))}</Text>
            <Text style={{ fontSize: 14, lineHeight: 21, color: remaining < 0 ? C.warning : C.muted }}>{remaining < 0 ? 'over limit' : remaining === 0 ? 'at your limit' : 'left to spend'}</Text>
          </View>
          <View style={{ gap: 8 }}>
            <SpendingProgress spent={spent} limit={value} />
            <SpentLine spent={spent} limit={value} />
          </View>
        </>}
    </View>;
  }
  // Only a new month shows "Reading…"; a refresh of the same month keeps the current figures.
  // Keep the last height while reading so the card does not jump.
  const reading = loading && resolvedMonth !== month;
  const left = value === null ? 0 : value - spent;
  // Set and Edit both open this month's Monthly Limit screen (one action opens one screen).
  const action = reading || error ? null : value === null
    ? (hideSetup ? null : <Chip kind="add" label="Set" accessibilityLabel="Set a monthly limit" onPress={() => router.push({ pathname: '/monthly-limit', params: { month } })} />)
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
            : value === null ? <Text accessibilityLiveRegion="polite" style={ui.caption}>No monthly limit · {formatCentavos(spent)} spent</Text>
            // What is left leads, as on the other status cards, one size smaller than an active limit's figure.
            : <View accessible accessibilityLabel={spendingLimitStatus(left)} accessibilityLiveRegion="polite" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 6 }}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ flexShrink: 1, fontSize: 24, lineHeight: 32, fontWeight: '700', color: left < 0 ? C.warning : C.text }}>{formatCentavos(Math.abs(left))}</Text>
              <Text style={[ui.caption, left < 0 && { color: C.warning }]}>{left < 0 ? 'over limit' : left === 0 ? 'at your limit' : 'left to spend'}</Text>
            </View>}
        </View>
      </View>
      {action && <View style={{ paddingLeft: stackAction ? 12 : 0 }}>{action}</View>}
    </View>
    {!!error && !reading && <View style={{ paddingLeft: 12 }}><BulsaButton secondary title="Try Again" onPress={() => void reload()} /></View>}
    {!reading && !error && value !== null && <View style={{ paddingLeft: 12, gap: 8 }}><SpendingProgress spent={spent} limit={value} /><SpentLine spent={spent} limit={value} /></View>}
  </View>;
}
