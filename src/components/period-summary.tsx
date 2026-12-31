import { withInteractionSound } from '../services/feedback';
import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useResponsive } from '../hooks/use-responsive';
import { columnWidth, estimateTextWidth, shouldStack } from '../lib/responsive';
import type { Ledger } from '../types/wallet';
import { spendingRange, spendingStatistics, shiftSpendingDate, type SpendingPeriod } from '../lib/spending-statistics';
import { monthName, readableDateRange } from '../lib/display-date';
import { CARD_PADDING } from '../constants/shape';
import { useCurrentDate } from '../hooks/use-current-date';
import { useUI } from './bulsa-form';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { BulsaSymbol } from './bulsa-symbol';
import { Icons, SegmentedControl, type SymbolName } from './bulsa-ui';
import { MoneyText } from './money-text';
import { ActivityCategoryBreakdown } from './activity-category-breakdown';
import { cardLook, useAmountFont, useCounted } from './overview-parts';

const PERIODS: { value: SpendingPeriod; label: string }[] = [
  { value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' },
];
const chevronLeft: SymbolName = { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' };
// "Dec 11, 2026": short month names, as in the drafts ("May" has no short form to drop).
const shortMonths = (text: string) => text.replace(/\b(January|February|March|April|June|July|August|September|October|November|December)\b/g, name => name.slice(0, 3));

/** One total of the chosen time. */
function TotalCard({ label, centavos, width, scope }: { label: 'Income' | 'Expenses'; centavos: number; width: number; scope: string }) {
  const { colors: C } = useBulsaLook();
  const font = useAmountFont(), moved = useCounted(centavos, scope);
  return <View style={[cardLook(C), styles.card, { width }]}>
    <Text style={[styles.label, { color: C.muted }]}>{label}</Text>
    <MoneyText label={label} centavos={centavos} moved={moved} font={font} size={18} lineHeight={24} maxWidth={width - 2 * CARD_PADDING}
      color={label === 'Income' && centavos ? C.income : C.text} />
  </View>;
}

/** The time that is looked at. chosen: any day of it, or null to follow today across midnight. */
export type SummaryPeriod = { period: SpendingPeriod; chosen: string | null };

/** Spending, income and categories of a day, week, month or year. One choice of dates changes them all. */
export const PeriodSummary = memo(function PeriodSummary({ data, value: { period, chosen }, onChange, onCategory }: {
  data: Ledger; value: SummaryPeriod; onChange: (value: SummaryPeriod) => void;
  /** A tapped category, with the first and last day it was counted for. Without it only the totals show. */ onCategory?: (category: string, start: string, end: string) => void;
}) {
  const today = useCurrentDate(), ui = useUI();
  const { colors } = useBulsaLook();
  const { fontScale, contentWidth } = useResponsive();
  // Expenses/Income cards stack when two typical amounts cannot sit side by side. Amounts may shrink to 75%
  // to stay on one line, so the fit uses 75% of the amount width plus card padding.
  const amountWidth = estimateTextWidth('₱1,000.00', 18, fontScale, true);
  const cardNeeds = Math.max(amountWidth * 0.75, estimateTextWidth('Expenses', 14, fontScale)) + 2 * CARD_PADDING;
  const stackCards = shouldStack({ available: contentWidth, gap: 10, itemWidths: [cardNeeds, cardNeeds] });
  const cardWidth = stackCards ? contentWidth : columnWidth(contentWidth, 10, 2);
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
  const dateLabel = period === 'month' ? monthName(range.start.slice(0, 7)) : shortMonths(readableDateRange(range.start, range.end));
  const arrow = (direction: 'Previous' | 'Next', target: string | null) => <Pressable accessibilityRole="button" accessibilityLabel={`${direction} ${periodName}`}
    accessibilityState={{ disabled: !target }} disabled={!target} onPress={withInteractionSound(() => setChosen(target), 'selection')}
    style={({ pressed }) => [cardLook(colors), styles.arrow, pressed && { opacity: 0.75 }]}>
    <BulsaSymbol name={direction === 'Previous' ? chevronLeft : Icons.chevron} size={24} tintColor={colors.text} accessible={false} style={{ opacity: target ? 1 : 0.4 }} />
  </Pressable>;
  return <View style={styles.section}>
    <SegmentedControl label="Period" options={PERIODS} value={period} onChange={next => onChange({ period: next, chosen: null })} />
    <View style={styles.date}>
      {arrow('Previous', previous)}
      <View style={styles.dateWords}>
        <Text accessibilityLiveRegion="polite" style={[styles.dateLabel, { color: colors.text }]}>{dateLabel}</Text>
        <Text accessibilityRole="header" style={[styles.label, { textAlign: 'center', color: colors.muted }]}>{heading}</Text>
      </View>
      {arrow('Next', next)}
    </View>
    {range.start !== current.start && <Pressable accessibilityRole="button" accessibilityLabel="Back to Today" onPress={withInteractionSound(() => setChosen(null), 'selection')} style={styles.today}><Text style={ui.backLabel}>Back to Today</Text></Pressable>}
    {result.value ? <>
      <View style={{ flexDirection: stackCards ? 'column' : 'row', gap: 10 }}>
        <TotalCard label="Expenses" centavos={result.value.totalCentavos} width={cardWidth} scope={range.start + range.end} />
        <TotalCard label="Income" centavos={result.value.incomeCentavos} width={cardWidth} scope={range.start + range.end} />
      </View>
      {onCategory && <ActivityCategoryBreakdown key={range.start + range.end} data={data} period={result.value} onSelect={category => { if (category) onCategory(category, range.start, range.end); }} />}
    </> : <Text style={ui.error}>{result.error}</Text>}
  </View>;
});

const styles = StyleSheet.create({
  section: { gap: 16 },
  date: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  dateWords: { flex: 1, minWidth: 0 },
  dateLabel: { textAlign: 'center', fontSize: 17, lineHeight: 24, fontWeight: '600' },
  arrow: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  today: { minHeight: 48, marginVertical: -12, paddingHorizontal: 12, alignSelf: 'center', justifyContent: 'center' },
  card: { padding: CARD_PADDING, gap: 2 },
  label: { flexShrink: 1, fontSize: 14, lineHeight: 20 },
});
