import { withInteractionSound } from '../services/feedback';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useBudgetPeriods } from '../hooks/use-budget-periods';
import { useMonthlyLimit } from '../hooks/use-monthly-limit';
import { periodSpending } from '../lib/budget-periods';
import { resolveSpendingLimit } from '../lib/spending-limits';
import { useSpendingLimits } from '../hooks/use-spending-limits';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { displayDate, monthName } from '../lib/display-date';
import { monthlyTotals } from '../lib/ledger';
import { formatCentavos, spendingLimitProgressPercent, spendingLimitStatus } from '../lib/money';
import type { Transaction } from '../types/transaction';
import type { Ledger } from '../types/wallet';
import { useUI } from './bulsa-form';

type LimitProps = { date: string; data: Ledger; amount: number | null; original?: Transaction };

/**
 * The spending limit that covers `date` (custom or recurring plan, else the month's limit) and the
 * spending in it with this expense included. null while reading, on a read failure, or with no limit.
 */
function useExpenseLimit({ date, data, amount, original }: LimitProps) {
  const { periods, loading, error } = useBudgetPeriods();
  const month = date.slice(0, 7);
  const monthly = useMonthlyLimit(month);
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
  // Spending before this entry (an edited expense's old amount is taken out) and with it.
  const before = spent - (includesOriginal ? original.amountCentavos : 0);
  const projected = amount === null ? spent : before + amount;
  if (!Number.isSafeInteger(projected) || projected < 0) return null;
  return {
    title: period?.title ?? 'Spending limit',
    dateLabel: period ? displayDate(period.startDate) + ' – ' + displayDate(period.endDate) : monthName(month),
    limit, spent, before, projected,
  };
}

/** One line above the form's button: what is left after this expense, with a mini bar. Tap for details. */
export function ExpenseLimitPreview(props: LimitProps) {
  const [expanded, setExpanded] = useState(false);
  const ui = useUI();
  const { colors: C } = useBulsaTheme();
  const result = useExpenseLimit(props);
  if (!result) return null;
  const { title, dateLabel, limit, spent, projected } = result;
  const summary = spendingLimitStatus(limit - projected) + (props.amount === null ? '' : ' after this expense');
  const percent = spendingLimitProgressPercent(projected, limit);
  return <Pressable accessibilityRole="button" accessibilityLabel={summary} accessibilityHint={expanded ? undefined : 'Shows the limit details'} accessibilityState={{ expanded }}
    style={{ minHeight: 44, justifyContent: 'center', gap: 6, paddingHorizontal: 4 }} onPress={withInteractionSound(() => setExpanded(value => !value), 'toggle')}>
    <Text style={ui.caption}>{summary}</Text>
    <View accessible={false} style={{ height: 6, borderRadius: 3, backgroundColor: C.track, overflow: 'hidden' }}>
      <View style={{ width: `${percent}%`, height: 6, backgroundColor: projected > limit ? C.warning : C.accent }} />
    </View>
    {expanded && <Text style={ui.caption}>{title} · {dateLabel}{'\n'}{formatCentavos(spent)} spent of {formatCentavos(limit)}</Text>}
  </Pressable>;
}

const left = (remaining: number) => remaining < 0 ? `${formatCentavos(-remaining)} over` : `${formatCentavos(remaining)} left`;

/** Review row: the limit's room before → after this expense ("₱500.00 → ₱380.00 left"). */
export function ExpenseLimitReviewRow(props: LimitProps & { renderRow: (label: string, before: string, after: string) => ReactNode }) {
  const result = useExpenseLimit(props);
  if (!result || props.amount === null || !Number.isSafeInteger(result.limit - result.before)) return null;
  return <>{props.renderRow(result.title, formatCentavos(result.limit - result.before), left(result.limit - result.projected))}</>;
}
