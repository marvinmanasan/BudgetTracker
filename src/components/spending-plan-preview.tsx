import { memo, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { HIDDEN_AMOUNT, HIDDEN_LABEL, amountText, useMoneyHidden } from '../hooks/money-privacy';
import { useBudgetPeriods } from '../hooks/use-budget-periods';
import { useBulsaLook, useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useCurrentDate } from '../hooks/use-current-date';
import { useMonthlyLimit } from '../hooks/use-monthly-limit';
import { useResponsive } from '../hooks/use-responsive';
import { useSafeRouter } from '../hooks/use-safe-router';
import { useSpendingLimits } from '../hooks/use-spending-limits';
import { periodSpending } from '../lib/budget-periods';
import { monthName } from '../lib/display-date';
import { monthlyTotals } from '../lib/ledger';
import { percentLabel } from '../lib/money';
import { limitWindow, resolveSpendingLimit } from '../lib/spending-limits';
import type { Ledger } from '../types/wallet';
import { briefRange } from './budget-period-card';
import { ReadState, useUI } from './bulsa-form';
import { BulsaSymbol } from './bulsa-symbol';
import { Chip, Icons } from './bulsa-ui';
import { MoneyText } from './money-text';
import { cardLook, EndLink, useAmountFont, useCounted } from './overview-parts';
import { SewnBar } from './stitches';

// The two fonts sit differently in their line.
const AMOUNT_LINE = { stitched: { lineHeight: 40, shift: 0 }, denim: { lineHeight: 42, shift: 3 } };
const wholeMonth = (start: string, end: string) => { const month = limitWindow('Monthly', start); return month.startDate === start && month.endDate === end; };

/** Overview's card for the spending limit in use today: a repeating limit, dates of your own, or the month. */
export const SpendingPlanPreview = memo(function SpendingPlanPreview({ data }: { data: Ledger }) {
  const router = useSafeRouter();
  const today = useCurrentDate(), month = today.slice(0, 7);
  const { colors: C } = useBulsaLook();
  const { rules, ...limits } = useSpendingLimits();
  const { periods, ...plans } = useBudgetPeriods();
  const monthly = useMonthlyLimit(month);
  const period = resolveSpendingLimit(rules, periods, today), rule = rules.find(item => item.id === period?.id);
  const spent = useMemo(() => {
    try { return period ? periodSpending(data, period) : monthlyTotals(data, month).expenseCentavos; }
    catch { return null; }
  }, [data, period, month]);
  for (const read of [limits, plans, ...(period ? [] : [monthly])]) {
    if (read.loading || read.error) return <ReadState loading={read.loading} error={read.error} retry={() => void read.reload()} />;
  }
  const limit = period ? period.limitCentavos : monthly.value;
  const pill = period ? rule?.cadence === 'Monthly' && wholeMonth(period.startDate, period.endDate) ? `Monthly · ${monthName(period.startDate.slice(0, 7)).split(' ')[0]}` : `${rule?.cadence ?? period.title} · ${briefRange(period.startDate, period.endDate, today)}` : `Monthly · ${monthName(month).split(' ')[0]}`;
  return <View style={[cardLook(C), styles.card]}>
    <View style={styles.top}>
      <View style={[styles.pill, { backgroundColor: C.soft }]}>
        <BulsaSymbol name={period && (!rule || rule.cadence === 'Custom') ? Icons.calendar : Icons.repeat} size={16} tintColor={C.accent} accessible={false} style={styles.icon} />
        <Text style={[styles.small, styles.pillText, { color: C.text }]}>{pill}</Text>
      </View>
      <EndLink title="Budgets" onPress={() => router.push(period && !rule ? { pathname: '/budgets', params: { period: 'auto' } } : '/budgets')} />
    </View>
    {spent === null ? <LimitError /> : limit === null ? <NoLimit spent={spent} onSet={() => router.push({ pathname: '/monthly-limit', params: { month } })} />
      : <LimitUse spent={spent} limit={limit} scope={pill} />}
  </View>;
});

function LimitError() { return <Text style={useUI().error}>Could not calculate spending.</Text>; }

function NoLimit({ spent, onSet }: { spent: number; onSet: () => void }) {
  const ui = useUI(), hidden = useMoneyHidden();
  return <View style={styles.none}>
    <View style={styles.shrink}>
      <Text style={ui.heading}>No monthly limit</Text>
      <Text accessibilityLabel={hidden ? HIDDEN_LABEL : undefined} style={ui.caption}>{amountText(spent, hidden)} spent</Text>
    </View>
    <Chip kind="add" label="Set a limit" onPress={onSet} />
  </View>;
}

function LimitUse({ spent, limit, scope }: { spent: number; limit: number; scope: string }) {
  const { colors: C, preferences } = useBulsaTheme(), line = AMOUNT_LINE[preferences.themeStyle];
  const font = useAmountFont(), hidden = useMoneyHidden();
  const { contentWidth } = useResponsive();
  const left = limit - spent, over = left < 0, percent = percentLabel(spent, limit);
  const moved = useCounted(Math.abs(left), scope + limit + over);
  const quiet = [styles.small, { color: C.muted }];
  return <>
    <View style={styles.amount}>
      <MoneyText centavos={Math.abs(left)} moved={moved} font={font} color={over ? C.warning : C.text} size={36} {...line} centsSize={24} centsOpacity={0.8} maxWidth={contentWidth - 32} />
      <Text style={[styles.small, { color: over ? C.warning : C.muted }]}>{over ? 'over limit' : left === 0 ? 'at your limit' : 'left to spend'}</Text>
    </View>
    <View style={styles.use}>
      <SewnBar value={spent} whole={limit} color={C.progress} trackColor={C.track} overColor={C.warning} label="Spending limit used" valueText={over ? `${percent}, over your limit` : percent} />
      <View style={styles.line}>
        <Text accessibilityLabel={hidden ? HIDDEN_LABEL : undefined} style={[quiet, styles.shrink]}>{hidden ? `${HIDDEN_AMOUNT} spent of ${HIDDEN_AMOUNT}` : `${amountText(spent, false)} spent of ${amountText(limit, false)}`}</Text>
        <Text style={[styles.small, styles.percent, { color: over ? C.warning : C.text }]}>{percent}</Text>
      </View>
    </View>
  </>;
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 16 },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 16, flexShrink: 1 },
  icon: { flexShrink: 0 },
  pillText: { flexShrink: 1, fontWeight: '500' },
  none: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  shrink: { flexShrink: 1 },
  amount: { gap: 6, marginTop: -10 },
  use: { gap: 8 },
  small: { fontSize: 14, lineHeight: 20 },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 },
  percent: { marginLeft: 'auto', fontWeight: '600' },
});
