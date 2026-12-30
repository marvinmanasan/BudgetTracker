import { withInteractionSound } from '../services/feedback';
import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useResponsive } from '../hooks/use-responsive';
import { columnWidth, estimateTextWidth, shouldStack } from '../lib/responsive';
import type { Ledger } from '../types/wallet';
import { spendingRange, spendingStatistics, shiftSpendingDate, type SpendingPeriod } from '../lib/spending-statistics';
import { readableDateRange } from '../lib/display-date';
import { useCurrentDate } from '../hooks/use-current-date';
import { useUI } from './bulsa-form';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { BulsaSymbol } from './bulsa-symbol';
import { Icons, SegmentedControl, type SymbolName } from './bulsa-ui';
import { MoneyText } from './money-text';
import { ActivityCategoryBreakdown } from './activity-category-breakdown';
import { cardLook, HueTile, useAmountFont, useCounted } from './overview-parts';

const PERIODS: { value: SpendingPeriod; label: string }[] = [
  { value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' },
];
const chevronLeft: SymbolName = { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' };
// "Dec 11, 2026": short month names, as in the drafts ("May" has no short form to drop).
const shortMonths = (text: string) => text.replace(/\b(January|February|March|April|June|July|August|September|October|November|December)\b/g, name => name.slice(0, 3));

/** One total of the chosen time: income in green with a plus, spending in red with a minus. */
function TotalCard({ label, centavos, width, scope }: { label: 'Income' | 'Expenses'; centavos: number; width: number; scope: string }) {
  const { colors: C } = useBulsaLook();
  const font = useAmountFont(), income = label === 'Income', moved = useCounted(centavos, scope);
  return <View style={[cardLook(C), styles.card, { width }]}>
    <View style={styles.cardTop}>
      <HueTile size={32} icon={income ? Icons.income : Icons.expense} hue={income ? 'green' : 'red'} />
      <Text style={[styles.label, { color: C.muted }]}>{label}</Text>
    </View>
    <MoneyText label={label} centavos={centavos} moved={moved} sign={centavos === 0 ? undefined : income ? '+' : '−'} font={font} size={20} lineHeight={28} maxWidth={width - 32}
      color={centavos === 0 ? C.text : income ? C.income : C.warning} />
  </View>;
}

/** The time that is looked at. chosen: any day of it, or null to follow today across midnight. */
export type SummaryPeriod = { period: SpendingPeriod; chosen: string | null };

/** Income, spending and categories of a day, week, month or year. One choice of dates changes them all. */
export const PeriodSummary = memo(function PeriodSummary({ data, value: { period, chosen }, onChange, onCategory }: {
  data: Ledger; value: SummaryPeriod; onChange: (value: SummaryPeriod) => void;
  /** A tapped category, with the first and last day it was counted for. */ onCategory: (category: string, start: string, end: string) => void;
}) {
  const today = useCurrentDate(), ui = useUI();
  const { colors } = useBulsaLook();
  const { fontScale, contentWidth } = useResponsive();
  // Income/Expenses cards stack when two typical amounts cannot sit side by side. Amounts may shrink to 75%
  // to stay on one line, so the fit uses 75% of the amount width plus card padding.
  const amountWidth = estimateTextWidth('-₱1,000.00', 20, fontScale, true);
  // The tile and the longer label must share a line too, so "Expenses" never breaks.
  const labelWidth = Math.ceil(32 * Math.min(1.5, fontScale)) + 12 + estimateTextWidth('Expenses', 14, fontScale);
  const cardNeeds = Math.max(amountWidth * 0.75, labelWidth) + 32;
  const stackCards = shouldStack({ available: contentWidth, gap: 12, itemWidths: [cardNeeds, cardNeeds] });
  const cardWidth = stackCards ? contentWidth : columnWidth(contentWidth, 12, 2);
  const setChosen = (next: string | null) => onChange({ period, chosen: next });
  const anchor = chosen ?? today;
  const result = useMemo(() => {
    const name = { day: 'on this day', week: 'in this week', month: 'in this month', year: 'in this year' }[period];
    try { return { value: { ...spendingStatistics(data, anchor, period), name }, error: '' }; }
    catch (cause) { return { value: null, error: cause instanceof Error ? cause.message : 'Could not calculate spending.' }; }
  }, [data, anchor, period]);
  const range = spendingRange(anchor, period), current = spendingRange(today, period);
  const previous = shiftSpendingDate(anchor, period, -1), next = shiftSpendingDate(anchor, period, 1);
  const heading = range.start === current.start ? { day: 'Today', week: 'This Week', month: 'This Month', year: 'This Year' }[period] : { day: 'Daily Summary', week: 'Weekly Summary', month: 'Monthly Summary', year: 'Yearly Summary' }[period];
  const periodName = { day: 'Day', week: 'Week', month: 'Month', year: 'Year' }[period];
  const dateLabel = shortMonths(readableDateRange(range.start, range.end));
  // Small unboxed arrows (48 dp tap area) either side of the date.
  const arrow = (direction: 'Previous' | 'Next', target: string | null) => <Pressable accessibilityRole="button" accessibilityLabel={`${direction} ${periodName}`}
    accessibilityState={{ disabled: !target }} disabled={!target} onPress={withInteractionSound(() => setChosen(target), 'selection')}
    style={({ pressed }) => ({ width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: !target ? 0.4 : pressed ? 0.75 : 1 })}>
    <BulsaSymbol name={direction === 'Previous' ? chevronLeft : Icons.chevron} size={20} tintColor={colors.accent} accessible={false} />
  </Pressable>;
  return <View style={styles.section}>
    <View style={[ui.row, { justifyContent: 'space-between' }]}>
      <Text accessibilityRole="header" style={ui.heading}>{heading}</Text>
      {range.start !== current.start && <Pressable accessibilityRole="button" accessibilityLabel="Back to Today" onPress={withInteractionSound(() => setChosen(null), 'selection')} style={ui.back}><Text style={ui.backLabel}>Back to Today</Text></Pressable>}
    </View>
    <SegmentedControl label="Period" options={PERIODS} value={period} onChange={next => onChange({ period: next, chosen: null })} />
    <View style={styles.date}>
      {arrow('Previous', previous)}
      <Text accessibilityLiveRegion="polite" style={{ flexShrink: 1, textAlign: 'center', fontSize: 16, lineHeight: 24, fontWeight: '600', color: colors.text }}>{dateLabel}</Text>
      {arrow('Next', next)}
    </View>
    {result.value ? <>
      <View style={{ flexDirection: stackCards ? 'column' : 'row', gap: 12 }}>
        <TotalCard label="Income" centavos={result.value.incomeCentavos} width={cardWidth} scope={range.start + range.end} />
        <TotalCard label="Expenses" centavos={result.value.totalCentavos} width={cardWidth} scope={range.start + range.end} />
      </View>
      <ActivityCategoryBreakdown key={range.start + range.end} data={data} period={result.value} onSelect={category => { if (category) onCategory(category, range.start, range.end); }} />
    </> : <Text style={ui.error}>{result.error}</Text>}
  </View>;
});

const styles = StyleSheet.create({
  section: { gap: 16 },
  date: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, marginVertical: -10 },
  card: { padding: 16, gap: 8 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { flexShrink: 1, fontSize: 14, lineHeight: 20 },
});
