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

export function SpendingLimitsPanel({ data, periods, children }: { data: Ledger; periods: BudgetPeriod[]; children: ReactNode }) {
  const { rules, loading, error, reload } = useSpendingLimits();
  const [showHistory, setShowHistory] = useState(false);
  const today = useCurrentDate();
  const router = useRouter();
  const active = resolveSpendingLimit(rules, periods, today);
  const rule = rules.find(item => item.id === active?.id);
  if (loading || error) return <ReadState loading={loading} error={error} retry={reload} />;

  return <View style={{ gap: 12 }}>
    {active && rule ? <SpendingLimitCard data={data} period={active} rule={rule} /> : children}
    <BulsaButton title={active ? 'New spending limit' : 'Set a spending limit'} secondary={!!active}
      onPress={() => router.push('/spending-limit')} />
    <BulsaButton secondary title={showHistory ? 'Hide saved limits' : 'History and saved limits'} onPress={() => setShowHistory(value => !value)} />
      {showHistory && <>
        {rules.filter(item => item.id !== rule?.id).map(item => <BulsaButton secondary key={item.id}
          title={item.cadence + ' · ' + displayDate(item.startDate) + (item.endDate ? ' – ' + displayDate(item.endDate) : '')}
          onPress={() => router.push({ pathname: '/spending-limit', params: { id: item.id } })} />)}
        {rule && children}
      </>}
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
    <View style={[ui.row, { justifyContent: 'space-between' }]}>
      <Text style={ui.heading}>{rule.cadence} limit</Text>
      <Text style={ui.caption}>{range}</Text>
    </View>
    <Text style={[ui.money, { color: remaining < 0 ? colors.warning : colors.accent }]}>{spendingLimitStatus(remaining)}</Text>
    <SpendingProgress spent={spent} limit={period.limitCentavos} />
    <Text style={ui.caption}>{formatCentavos(spent)} spent of {formatCentavos(period.limitCentavos)}</Text>
    {!compact && allocations.length > 0 && <>
      <BulsaButton secondary title={showCategories ? 'Hide categories' : 'Category limits'} onPress={() => setShowCategories(value => !value)} />
      {showCategories && allocations.map(row => {
        const categorySpent = categoryTotals.get(row.category) ?? 0;
        return <View key={row.category} style={{ gap: 4 }}>
          <Text style={ui.body}>{row.category}</Text>
          <SpendingProgress spent={categorySpent} limit={row.limitCentavos} />
          <Text style={ui.caption}>{formatCentavos(categorySpent)} of {formatCentavos(row.limitCentavos)}</Text>
        </View>;
      })}
    </>}
    <BulsaButton secondary title={compact ? 'View spending limits' : 'Edit limit'} onPress={() => router.push(compact
      ? '/budgets' : { pathname: '/spending-limit', params: { id: rule.id } })} />
  </View>;
}
