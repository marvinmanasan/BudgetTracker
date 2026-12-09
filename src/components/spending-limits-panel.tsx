import { useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSpendingLimits } from '../hooks/use-spending-limits';
import { useCurrentDate } from '../hooks/use-current-date';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { periodSpending, type BudgetPeriod } from '../lib/budget-periods';
import { displayDate } from '../lib/display-date';
import { formatCentavos, spendingLimitStatus } from '../lib/money';
import { limitAllocations, resolveSpendingLimit, type SpendingLimit } from '../lib/spending-limits';
import type { Ledger } from '../types/wallet';
import { ReadState, useUI } from './bulsa-form';
import { BulsaButton } from './bulsa-button';
import { SpendingProgress } from './monthly-limit-notice';
import { ManageRow } from './manage-row';

// Budgets layout: one status card first, then the Manage list.
// `status(nested)` draws the monthly or custom-plan card; `manage` holds the rows that belong to it.
// nested is true when it is drawn inside the Spending Limits row, where it drops its own setup button.
// An active spending limit takes the status slot, as before; the monthly view then moves
// inside the Spending Limits row so it stays reachable.
export function SpendingLimitsPanel({ data, periods, status, manage }: { data: Ledger; periods: BudgetPeriod[]; status: (nested: boolean) => ReactNode; manage?: ReactNode }) {
  const { rules, loaded, loading, error, reload } = useSpendingLimits();
  // null until the user taps the row: it then starts open when saved limits exist.
  const [showHistory, setShowHistory] = useState<boolean | null>(null);
  const today = useCurrentDate();
  const router = useRouter();
  const ui = useUI();
  const active = resolveSpendingLimit(rules, periods, today);
  const rule = rules.find(item => item.id === active?.id);
  if (error || !loaded) return <ReadState loading={loading} error={error} retry={reload} />;
  const others = rules.filter(item => item.id !== rule?.id);
  const open = showHistory ?? rules.length > 0;
  const summary = active && rule ? `${rule.cadence} Active` : rules.length ? `${rules.length} Saved` : 'None Yet';

  return <View style={{ gap: 16 }}>
    {active && rule ? <SpendingLimitCard data={data} period={active} rule={rule} /> : status(false)}
    <Text accessibilityRole="header" style={[ui.heading, { marginTop: 8 }]}>Manage</Text>
    {!(active && rule) && manage}
    <ManageRow title="Spending Limits" summary={summary} expanded={open} onPress={() => setShowHistory(!open)}>
      {open && <>
        <Text style={ui.caption}>Limits that repeat daily, weekly or monthly, or a plan for dates you choose, like payday to payday.</Text>
        {others.map(item => <BulsaButton secondary key={item.id}
          title={item.cadence + ' · ' + displayDate(item.startDate) + (item.endDate ? ' – ' + displayDate(item.endDate) : '')}
          onPress={() => router.push({ pathname: '/spending-limit', params: { id: item.id } })} />)}
        <BulsaButton secondary title="New Spending Limit" onPress={() => router.push('/spending-limit')} />
        {/* Without older plans the Spending Plans row is hidden, so its Custom Dates shortcut lives here. */}
        {!periods.length && <BulsaButton secondary title="New Plan for Custom Dates" onPress={() => router.push({ pathname: '/spending-limit', params: { cadence: 'Custom' } })} />}
        {active && rule && <View style={{ gap: 12 }}>
          <Text style={ui.caption}>Your monthly plan, shown while this limit is active</Text>
          {status(true)}
          {manage}
        </View>}
      </>}
    </ManageRow>
  </View>;
}

export function SpendingLimitCard({ data, period, rule, compact = false }: {
  data: Ledger; period: BudgetPeriod; rule: SpendingLimit; compact?: boolean;
}) {
  const router = useRouter();
  const ui = useUI();
  const { colors } = useBulsaTheme();
  const [showCategories, setShowCategories] = useState(false);
  let spent: number;
  try { spent = periodSpending(data, period); }
  catch { return <Text style={ui.error}>Could not calculate spending.</Text>; }
  const remaining = period.limitCentavos - spent;
  const allocations = limitAllocations(rule);
  const categoryTotals = new Map<string, number>();
  if (showCategories && !compact) {
    for (const entry of data.transactions) {
      if (entry.type === 'expense' && entry.date >= period.startDate && entry.date <= period.endDate) {
        categoryTotals.set(entry.category, (categoryTotals.get(entry.category) ?? 0) + entry.amountCentavos);
      }
    }
  }
  const range = displayDate(period.startDate) + (period.startDate === period.endDate ? '' : ' – ' + displayDate(period.endDate));
  return <View style={[ui.card, { gap: 12 }]}>
    <Text style={ui.caption}>{rule.cadence} Limit · {range}</Text>
    <Text accessibilityLiveRegion="polite" style={[ui.money, { color: remaining < 0 ? colors.warning : colors.accent }]}>{spendingLimitStatus(remaining)}</Text>
    <SpendingProgress spent={spent} limit={period.limitCentavos} />
    <Text style={ui.caption}>{formatCentavos(spent)} spent of {formatCentavos(period.limitCentavos)}</Text>
    {!compact && allocations.length > 0 && <>
      <BulsaButton secondary title={showCategories ? 'Hide Category Limits' : 'Category Limits'} onPress={() => setShowCategories(value => !value)} />
      {showCategories && allocations.map(row => {
        const categorySpent = categoryTotals.get(row.category) ?? 0;
        return <View key={row.category} style={{ gap: 4 }}>
          <Text style={ui.body}>{row.category}</Text>
          <SpendingProgress spent={categorySpent} limit={row.limitCentavos} />
          <Text style={ui.caption}>{formatCentavos(categorySpent)} of {formatCentavos(row.limitCentavos)}</Text>
        </View>;
      })}
    </>}
    <BulsaButton secondary={compact} title={compact ? 'View Spending Limits' : 'Edit Limit'} onPress={() => router.push(compact
      ? '/budgets' : { pathname: '/spending-limit', params: { id: rule.id } })} />
  </View>;
}
