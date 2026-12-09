import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useMonthlyLimit } from '../hooks/use-monthly-limit';
import { formatCentavos, spendingLimitProgressPercent, spendingLimitStatus } from '../lib/money';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { BulsaButton } from './bulsa-button';
import { useUI } from './bulsa-form';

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

// compact: one tappable summary for Overview. Otherwise: the Budgets status card body
// (no card of its own; Budgets wraps it with the month picker). hideSetup drops the
// "Set a spending limit" button when this is shown inside the Spending Limits row.
export function MonthlyLimitNotice({ month, spent, compact = false, hideSetup = false }: { month: string; spent: number; compact?: boolean; hideSetup?: boolean }) {
  const [summaryHeight, setSummaryHeight] = useState(240);
  const router = useRouter();
  const ui = useUI();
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
  return <View onLayout={event => { if (!reading) setSummaryHeight(event.nativeEvent.layout.height); }} style={{ gap: 8, minHeight: reading ? summaryHeight : undefined }} accessibilityState={{ busy: loading }}>
    {reading ? <Text style={ui.caption}>Reading monthly limit…</Text> : error ? <>
      <Text style={ui.error}>{error}</Text>
      <BulsaButton secondary title="Try Again" onPress={() => void reload()} />
    </> : <>
      {value === null ? <>
        <Text style={ui.heading}>No monthly limit</Text>
        <Text style={ui.body}>{formatCentavos(spent)} spent so far</Text>
        <Text style={ui.caption}>Set a limit to see how much is left to spend this month.</Text>
      </> : <>
        <Text accessibilityLiveRegion="polite" style={ui.title}>{value > spent ? `${formatCentavos(value - spent)} left in your monthly plan` : spendingLimitStatus(value - spent)}</Text>
        <SpendingProgress spent={spent} limit={value} />
        <Text style={ui.body}>{formatCentavos(spent)} spent of {formatCentavos(value)}</Text>
      </>}
      {(value !== null || !hideSetup) && <BulsaButton title={value === null ? 'Set a spending limit' : 'Edit Monthly Limit'} onPress={() => router.push(value === null ? '/spending-limit' : { pathname: '/monthly-limit', params: { month } })} />}
    </>}
  </View>;
}
