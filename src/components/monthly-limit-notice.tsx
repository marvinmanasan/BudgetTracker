import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useMonthlyLimit } from '../hooks/use-monthly-limit';
import { formatCentavos, spendingLimitProgressPercent, spendingLimitStatus } from '../lib/money';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { monthName } from '../lib/display-date';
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

export function MonthlyLimitNotice({ month, spent, projected, disabled = false, compact = false, budgetSummary = false, hideSetup = false, bare = false }: { month: string; spent: number; projected?: number; disabled?: boolean; compact?: boolean; budgetSummary?: boolean; hideSetup?: boolean; bare?: boolean }) {
  const [summaryHeight, setSummaryHeight] = useState(240);
  const router = useRouter();
  const ui = useUI();
  const { value, loading, error, reload } = useMonthlyLimit(month);
  if (compact) return <View style={ui.card}>
    {loading ? <Text style={ui.caption}>Reading monthly limit…</Text> : error ? <><Text style={ui.error}>{error}</Text><BulsaButton secondary disabled={disabled} title="Try Again" onPress={() => void reload()} /></> : <Pressable
      accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
      accessibilityLabel={value === null ? 'No Monthly Limit Set. Open Budgets.' : `Monthly Spending Limit ${formatCentavos(value)}. ${spendingLimitStatus(value - spent)}. Open Budgets.`}
      onPress={() => router.push('/budgets')} style={{ minHeight: 48, justifyContent: 'center', gap: 6 }}>
      <Text style={ui.caption}>{value === null ? 'No Monthly Limit Set' : `Monthly Spending Limit ${formatCentavos(value)}`}</Text>
      <Text style={ui.heading}>{value === null ? 'View Budgets ›' : `${spendingLimitStatus(value - spent)}`}</Text>
    </Pressable>}
    {!loading && !error && value !== null && <SpendingProgress spent={spent} limit={value} />}
  </View>;
  if (budgetSummary) return <View onLayout={event => { if (!loading) setSummaryHeight(event.nativeEvent.layout.height); }} style={[bare ? { gap: 8 } : ui.card, { minHeight: loading ? summaryHeight : undefined }]} accessibilityState={{ busy: loading }}>
    {loading ? <Text style={ui.caption}>Reading monthly limit…</Text> : error ? <>
      <Text style={ui.error}>{error}</Text>
      <BulsaButton secondary title="Try Again" onPress={() => void reload()} />
    </> : <>
      {!bare && <Text style={ui.caption}>Monthly Spending Plan · {monthName(month)}</Text>}
      {value === null ? <>
        <Text style={ui.heading}>No monthly limit</Text>
        <Text style={ui.body}>{formatCentavos(spent)} spent so far</Text>
        {bare && <Text style={ui.caption}>Set a limit to see how much is left to spend this month.</Text>}
      </> : <>
        <Text accessibilityLiveRegion="polite" style={ui.title}>{value > spent ? `${formatCentavos(value - spent)} left in your monthly plan` : spendingLimitStatus(value - spent)}</Text>
        <SpendingProgress spent={spent} limit={value} />
        <Text style={ui.body}>{formatCentavos(spent)} spent of {formatCentavos(value)}</Text>
      </>}
      {(value !== null || !hideSetup) && <BulsaButton secondary={value !== null && !bare} disabled={disabled} title={value === null ? 'Set a spending limit' : 'Edit Monthly Limit'} onPress={() => router.push(value === null ? '/spending-limit' : { pathname: '/monthly-limit', params: { month } })} />}
    </>}
  </View>;
  return <View style={ui.card}>
    {loading ? <Text style={ui.caption}>Reading monthly limit…</Text> : error ? <><Text style={ui.error}>{error}</Text><BulsaButton secondary disabled={disabled} title="Try Again" onPress={() => void reload()} /></> : value === null ?
      <><Text style={ui.body}>No Monthly Limit Set</Text><Text style={ui.caption}>Your spending is still recorded. Total Budget is your money; this limit is a separate spending plan.</Text></> :
      <><Text style={ui.body}>Monthly Spending Limit · {monthName(month)}</Text><Text style={ui.heading}>{formatCentavos(value)}</Text><Text style={ui.body}>Spent: {formatCentavos(spent)}</Text><SpendingProgress spent={projected ?? spent} limit={value} /><Text style={ui.body}>{projected !== undefined ? 'After Saving · ' : ''}{spendingLimitStatus(value - (projected ?? spent))}</Text></>}
    {!loading && !error && <BulsaButton secondary disabled={disabled} title={value === null ? 'Set Monthly Limit' : 'Edit Monthly Limit'} onPress={() => router.push({ pathname: '/monthly-limit', params: { month } })} />}
  </View>;
}
