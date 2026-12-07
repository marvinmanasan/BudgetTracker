import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useBudgetPeriods } from '../hooks/use-budget-periods';
import { useMonthlyLimit } from '../hooks/use-monthly-limit';
import { periodSpending } from '../lib/budget-periods';
import { resolveSpendingLimit } from '../lib/spending-limits';
import { useSpendingLimits } from '../hooks/use-spending-limits';
import { displayDate, monthName } from '../lib/display-date';
import { monthlyTotals } from '../lib/ledger';
import { formatCentavos, spendingLimitStatus } from '../lib/money';
import type { Transaction } from '../types/transaction';
import type { Ledger } from '../types/wallet';
import { useUI } from './bulsa-form';

export function ExpenseLimitPreview({ date, data, amount, original }: {
  date: string;
  data: Ledger;
  amount: number | null;
  original?: Transaction;
}) {
  const { periods, loading, error } = useBudgetPeriods();
  const month = date.slice(0, 7);
  const monthly = useMonthlyLimit(month);
  const [expanded, setExpanded] = useState(false);
  const ui = useUI();
  const schedules = useSpendingLimits();
  const period = useMemo(() => resolveSpendingLimit(schedules.rules, periods, date), [schedules.rules, periods, date]);
  const spent = useMemo(() => {
    if (loading || error || schedules.loading || schedules.error || (!period && (monthly.loading || monthly.error || monthly.value === null))) return null;
    try {
      return period ? periodSpending(data, period) : monthlyTotals(data, month).expenseCentavos;
    } catch {
      return null;
    }
  }, [data, error, loading, month, monthly.error, monthly.loading, monthly.value, period, schedules.error, schedules.loading]);
  if (spent === null) return null;
  const limit = period?.limitCentavos ?? monthly.value;
  if (limit === null) return null;

  const includesOriginal = original?.type === 'expense' && (period
    ? original.date >= period.startDate && original.date <= period.endDate
    : original.date.startsWith(month + '-'));
  const projected = amount === null ? spent : spent - (includesOriginal ? original.amountCentavos : 0) + amount;
  if (!Number.isSafeInteger(projected) || projected < 0) return null;

  const dateLabel = period ? displayDate(period.startDate) + ' – ' + displayDate(period.endDate) : monthName(month);
  const summary = spendingLimitStatus(limit - projected) + (amount === null ? '' : ' after this expense');
  return <View>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded }} style={{ minHeight: 44, justifyContent: 'center' }}
      onPress={() => setExpanded(value => !value)}>
      <Text style={ui.caption}>{summary}</Text>
    </Pressable>
    {expanded && <Text style={ui.caption}>{period?.title ?? 'Spending limit'} · {dateLabel}{'\n'}{formatCentavos(spent)} spent of {formatCentavos(limit)}</Text>}
  </View>;
}
