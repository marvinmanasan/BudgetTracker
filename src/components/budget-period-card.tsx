import { Text, View } from 'react-native';
import { useSafeRouter } from '../hooks/use-safe-router';
import { useUI } from './bulsa-form';
import { BulsaSymbol } from './bulsa-symbol';
import { Icons, type SymbolName } from './bulsa-ui';
import { periodSpending, type BudgetPeriod } from '../lib/budget-periods';
import type { Ledger } from '../types/wallet';
import { formatCentavos, spendingPlanResult } from '../lib/money';
import { displayDate, readableDateRange } from '../lib/display-date';
import { useCurrentDate } from '../hooks/use-current-date';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { RealMoney } from './flow-parts';
import { SoftButton, SpendingProgress, SpentLine, TextLink } from './monthly-limit-notice';

/** "Dec 9–13" for a range in this year; the year stays when the range leaves it. */
export function briefRange(start: string, end: string, today: string) {
  try {
    // Short month names ("Dec"), as in the drafts. "May" has no short form to drop.
    const range = readableDateRange(start, end).replace(/\b(January|February|March|April|June|July|August|September|October|November|December)\b/g, name => name.slice(0, 3));
    const year = today.slice(0, 4);
    return start.slice(0, 4) === year && end.slice(0, 4) === year ? range.replace(`, ${year}`, '') : range;
  } catch { return start === end ? displayDate(start) : `${displayDate(start)} – ${displayDate(end)}`; }
}

/** Soft pill with an icon at the top of a Budgets status card ("Weekly · Dec 9–13"). */
export function CadencePill({ icon, label }: { icon: SymbolName; label: string }) {
  const { colors: C } = useBulsaTheme();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 16, backgroundColor: C.soft, flexShrink: 1 }}>
    <BulsaSymbol name={icon} size={16} tintColor={C.accent} accessible={false} />
    <Text style={{ flexShrink: 1, fontSize: 14, lineHeight: 20, fontWeight: '500', color: C.text }}>{label}</Text>
  </View>;
}

/** Big remaining figure + its short caption. Over the limit switches to the warning color. */
export function StatusAmount({ remaining, caption, accessibilityLabel }: { remaining: number; caption: string; accessibilityLabel: string }) {
  const { colors: C } = useBulsaTheme();
  const { contentWidth } = useResponsive();
  return <View accessible accessibilityLabel={accessibilityLabel} accessibilityLiveRegion="polite" style={{ gap: 2 }}>
    <RealMoney centavos={Math.abs(remaining)} size={36} lineHeight={44} centsSize={24} centsOpacity={0.8} color={remaining < 0 ? C.warning : C.text} maxWidth={contentWidth - 34} />
    <Text style={{ fontSize: 14, lineHeight: 20, color: remaining < 0 ? C.warning : C.muted }}>{caption}</Text>
  </View>;
}

export function BudgetPeriodCard({ period, data, compact = false }: { period: BudgetPeriod; data: Ledger; compact?: boolean }) {
  const ui = useUI();
  const { colors } = useBulsaTheme();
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
  // Overview: the same status card as Budgets, with a "Budgets ›" link in place of Edit.
  // The link asks for today's plan, not this plan by id, so Budgets moves on once the plan ends.
  if (compact) return <View style={[ui.card, { gap: 16, padding: 16 }]}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <CadencePill icon={Icons.calendar} label={`${period.title} · ${briefRange(period.startDate, period.endDate, today)}`} />
      <TextLink title="Budgets" accessibilityLabel="View Spending Plan" onPress={() => router.push({ pathname: '/budgets', params: { period: 'auto' } })} />
    </View>
    {!upcoming && !ended && remaining > 0
      ? <StatusAmount remaining={remaining} caption="left in this plan" accessibilityLabel={result} />
      : <View style={{ gap: 2 }}>
        {(upcoming || ended) && <Text style={ui.caption}>{upcoming ? 'Upcoming' : 'Ended'} · {dateRange}</Text>}
        <Text accessibilityLiveRegion="polite" style={[ui.heading, { color: remaining < 0 && !upcoming ? colors.warning : colors.text }]}>{result}</Text>
      </View>}
    <View style={{ gap: 8 }}>
      <SpendingProgress spent={spent} limit={period.limitCentavos} />
      <SpentLine spent={spent} limit={period.limitCentavos} />
    </View>
  </View>;
  // Budgets status card (redesign): pill + Edit, big figure, bar, "spent of".
  const state = upcoming ? 'Upcoming' : ended ? 'Ended' : '';
  return <View style={[ui.card, { gap: 16, padding: 16 }]}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <CadencePill icon={Icons.calendar} label={`${period.title} · ${briefRange(period.startDate, period.endDate, today)}`} />
      <SoftButton small icon={Icons.edit} title="Edit" accessibilityLabel={`Edit ${period.title}`}
        onPress={() => router.push({ pathname: '/budget-period', params: { period: period.id } })} />
    </View>
    {!upcoming && !ended && remaining > 0
      ? <StatusAmount remaining={remaining} caption="left in this plan" accessibilityLabel={result} />
      : <View style={{ gap: 2 }}>
        {!!state && <Text style={ui.caption}>{state} · {dateRange}</Text>}
        <Text accessibilityLiveRegion="polite" style={[ui.heading, { color: remaining < 0 && !upcoming ? colors.warning : colors.text }]}>{result}</Text>
      </View>}
    <View style={{ gap: 8 }}>
      <SpendingProgress spent={spent} limit={period.limitCentavos} />
      <SpentLine spent={spent} limit={period.limitCentavos} />
    </View>
  </View>;
}
