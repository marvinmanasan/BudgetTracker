import { Text, View } from 'react-native';
import { useSafeRouter } from '../hooks/use-safe-router';
import { useUI } from './bulsa-form';
import { Chip, Icons } from './bulsa-ui';
import { periodSpending, type BudgetPeriod } from '../lib/budget-periods';
import type { Ledger } from '../types/wallet';
import { formatCentavos, spendingPlanResult } from '../lib/money';
import { displayDate, readableDateRange } from '../lib/display-date';
import { useCurrentDate } from '../hooks/use-current-date';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { LIMIT_CARD, LimitAmount } from './limit-amount';
import { SpendingProgress, SpentLine } from './monthly-limit-notice';

/** "Dec 9–13" for a range in this year; the year stays when the range leaves it. */
export function briefRange(start: string, end: string, today: string) {
  try {
    // Short month names ("Dec"), as in the drafts. "May" has no short form to drop.
    const range = readableDateRange(start, end).replace(/\b(January|February|March|April|June|July|August|September|October|November|December)\b/g, name => name.slice(0, 3));
    const year = today.slice(0, 4);
    return start.slice(0, 4) === year && end.slice(0, 4) === year ? range.replace(`, ${year}`, '') : range;
  } catch { return start === end ? displayDate(start) : `${displayDate(start)} – ${displayDate(end)}`; }
}

export function BudgetPeriodCard({ period, data }: { period: BudgetPeriod; data: Ledger }) {
  const ui = useUI();
  const { colors } = useBulsaLook();
  const router = useSafeRouter();
  const today = useCurrentDate();
  let spent: number;
  try { spent = periodSpending(data, period); }
  catch (cause) { return <Text style={ui.error}>{cause instanceof Error ? cause.message : 'Could not calculate spending.'}</Text>; }
  const upcoming = today < period.startDate;
  const ended = today > period.endDate;
  const remaining = period.limitCentavos - spent;
  let result = spendingPlanResult(remaining, ended);
  if (upcoming) result = `Spending Limit · ${formatCentavos(period.limitCentavos)}`;
  const dateRange = period.startDate === period.endDate ? displayDate(period.startDate)
    : `${displayDate(period.startDate)} – ${displayDate(period.endDate)}`;
  // Budgets status card: the dates, what is left with Edit on the same line, bar, "spent of".
  const state = upcoming ? 'Upcoming' : ended ? 'Ended' : '';
  const action = { label: 'Edit', accessibilityLabel: `Edit ${period.title}`, onPress: () => router.push({ pathname: '/budget-period', params: { period: period.id } }) };
  return <View style={[ui.card, LIMIT_CARD.card]}>
    <View style={LIMIT_CARD.top}>
      <Text style={ui.caption}>{`${period.title} · ${briefRange(period.startDate, period.endDate, today)}`}</Text>
      {!upcoming && !ended && remaining !== 0
        ? <LimitAmount remaining={remaining} words={remaining < 0 ? 'over your limit' : 'left in this plan'} spoken={result} action={action} />
        : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            {!!state && <Text style={ui.caption}>{state} · {dateRange}</Text>}
            <Text accessibilityLiveRegion="polite" style={[ui.heading, { color: remaining < 0 && !upcoming ? colors.warning : colors.text }]}>{result}</Text>
          </View>
          <Chip kind="value" icon={Icons.edit} {...action} />
        </View>}
    </View>
    <View style={LIMIT_CARD.use}>
      <SpendingProgress spent={spent} limit={period.limitCentavos} />
      <SpentLine spent={spent} limit={period.limitCentavos} />
    </View>
  </View>;
}
