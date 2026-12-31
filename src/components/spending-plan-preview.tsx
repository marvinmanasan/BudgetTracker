import { memo, useMemo, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CARD_PADDING, SHAPE } from '../constants/shape';
import { useBudgetPeriods } from '../hooks/use-budget-periods';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useCurrentDate } from '../hooks/use-current-date';
import { useMonthlyLimit } from '../hooks/use-monthly-limit';
import { useSafeRouter } from '../hooks/use-safe-router';
import { useSpendingLimits } from '../hooks/use-spending-limits';
import { periodSpending } from '../lib/budget-periods';
import { monthlyTotals } from '../lib/ledger';
import { formatCentavos, percentLabel } from '../lib/money';
import { limitWindow, resolveSpendingLimit } from '../lib/spending-limits';
import type { Ledger } from '../types/wallet';
import { briefRange } from './budget-period-card';
import { ReadState, useUI } from './bulsa-form';
import { LIMIT_CARD, LimitAmount, type LimitAction } from './limit-amount';
import { cardLook, EndLink, useCounted } from './overview-parts';
import { SewnBar } from './stitches';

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
  const { startDate, endDate } = period ?? limitWindow('Monthly', today);
  const range = `${period ? rule?.cadence ?? period.title : 'Monthly'} · ${briefRange(startDate, endDate, today)}`;
  const link: LimitAction = { label: 'Budgets', link: true, onPress: () => router.push(period && !rule ? { pathname: '/budgets', params: { period: 'auto' } } : '/budgets') };
  const name = <Text style={[styles.small, { color: C.muted }]}>{range}</Text>;
  if (spent !== null && limit === null) return <NoLimit spent={spent} onSet={() => router.push({ pathname: '/monthly-limit', params: { month } })} />;
  return <View style={[cardLook(C), styles.card]}>
    {spent === null ? <>{name}<LimitError link={link} /></>
      : limit === null ? null
      : <LimitUse name={name} spent={spent} limit={limit} scope={range} link={link} />}
  </View>;
});

function LimitError({ link }: { link: LimitAction }) {
  return <View style={styles.line}>
    <Text style={[useUI().error, styles.shrink]}>Could not calculate spending.</Text>
    <EndLink title={link.label} onPress={link.onPress} />
  </View>;
}

/** Without a limit there is little to show, so it is one line. */
function NoLimit({ spent, onSet }: { spent: number; onSet: () => void }) {
  const ui = useUI(), { colors: C } = useBulsaLook();
  return <View style={[cardLook(C), styles.line, styles.slim]}>
    <Text style={[ui.caption, styles.shrink]}>{formatCentavos(spent)} spent this month</Text>
    <EndLink title="Set a limit" accessibilityLabel="Set a monthly limit" onPress={onSet} />
  </View>;
}

function LimitUse({ name, spent, limit, scope, link }: { name: ReactNode; spent: number; limit: number; scope: string; link: LimitAction }) {
  const { colors: C } = useBulsaLook();
  const left = limit - spent, over = left < 0, percent = percentLabel(spent, limit);
  const moved = useCounted(Math.abs(left), scope + limit + over);
  return <>
    <View style={LIMIT_CARD.top}>
      {name}
      <LimitAmount remaining={left} moved={moved} words={over ? 'over limit' : left === 0 ? 'at your limit' : 'left to spend'} action={link} />
    </View>
    <View style={LIMIT_CARD.use}>
      <SewnBar value={spent} whole={limit} color={C.progress} trackColor={C.track} overColor={C.warning} label="Spending limit used" valueText={over ? `${percent}, over your limit` : percent} />
      <View style={styles.line}>
        <Text style={[styles.small, styles.shrink, { color: C.muted }]}>{`${formatCentavos(spent)} spent of ${formatCentavos(limit)}`}</Text>
        <Text style={[styles.small, styles.percent, { color: over ? C.warning : C.text }]}>{percent}</Text>
      </View>
    </View>
  </>;
}

const styles = StyleSheet.create({
  card: { padding: CARD_PADDING, ...LIMIT_CARD.card },
  slim: { minHeight: 52, alignContent: 'center', paddingLeft: CARD_PADDING, paddingRight: 12, borderRadius: SHAPE.pill },
  shrink: { flexShrink: 1 },
  small: { fontSize: 14, lineHeight: 20 },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 },
  percent: { marginLeft: 'auto', fontWeight: '600' },
});
