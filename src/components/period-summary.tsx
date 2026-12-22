import { withInteractionSound } from '../services/feedback';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useResponsive } from '../hooks/use-responsive';
import { estimateTextWidth, shouldStack } from '../lib/responsive';
import type { Ledger } from '../types/wallet';
import { spendingRange, spendingStatistics, shiftSpendingDate, type SpendingPeriod } from '../lib/spending-statistics';
import { readableDateRange } from '../lib/display-date';
import { useCurrentDate } from '../hooks/use-current-date';
import { useUI } from './bulsa-form';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { BulsaSymbol } from './bulsa-symbol';
import { Icons, SegmentedControl, type SymbolName } from './bulsa-ui';
import { SummaryCard } from './summary-card';

const PERIODS: { value: SpendingPeriod; label: string }[] = [
  { value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' },
];
const chevronLeft: SymbolName = { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' };
// "Dec 11, 2026": short month names, as in the drafts ("May" has no short form to drop).
const shortMonths = (text: string) => text.replace(/\b(January|February|March|April|June|July|August|September|October|November|December)\b/g, name => name.slice(0, 3));

export function PeriodSummary({ data }: { data: Ledger }) {
  const today = useCurrentDate(), ui = useUI();
  const { colors } = useBulsaTheme();
  const { fontScale, contentWidth } = useResponsive();
  // Income/Expenses cards stack when two typical amounts cannot sit side by side. Amounts may shrink to 75%
  // to stay on one line (see SummaryCard), so the fit uses 75% of the amount width plus card padding.
  const amountWidth = estimateTextWidth('-₱1,000.00', 20, fontScale, true);
  const stackCards = shouldStack({ available: contentWidth, gap: 12, itemWidths: [amountWidth * 0.75 + 32, amountWidth * 0.75 + 32] });
  // The icon tile sits beside the text when the card still leaves room for a 60%-size amount; otherwise above it.
  const cardWidth = stackCards ? contentWidth : (contentWidth - 12) / 2;
  const iconBox = Math.ceil(40 * Math.min(1.5, Math.max(1, fontScale)));
  const iconAbove = cardWidth - 32 - iconBox - 12 < amountWidth * 0.6;
  const [period, setPeriod] = useState<SpendingPeriod>('day');
  // null follows today across midnight/resume; historical navigation stays anchored.
  const [chosen, setChosen] = useState<string | null>(null);
  const anchor = chosen ?? today;
  const result = useMemo(() => {
    try { return { value: spendingStatistics(data, anchor, period), error: '' }; }
    catch (cause) { return { value: null, error: cause instanceof Error ? cause.message : 'Could not calculate spending.' }; }
  }, [data, anchor, period]);
  const range = spendingRange(anchor, period), current = spendingRange(today, period);
  const previous = shiftSpendingDate(anchor, period, -1), next = shiftSpendingDate(anchor, period, 1);
  const heading = range.start === current.start ? { day: 'Today', week: 'This Week', month: 'This Month', year: 'This Year' }[period] : { day: 'Daily Summary', week: 'Weekly Summary', month: 'Monthly Summary', year: 'Yearly Summary' }[period];
  const periodName = { day: 'Day', week: 'Week', month: 'Month', year: 'Year' }[period];
  const dateLabel = shortMonths(readableDateRange(range.start, range.end));
  // Small unboxed arrows (44 dp tap area) either side of the date.
  const arrow = (direction: 'Previous' | 'Next', target: string | null) => <Pressable accessibilityRole="button" accessibilityLabel={`${direction} ${periodName}`}
    accessibilityState={{ disabled: !target }} disabled={!target} onPress={withInteractionSound(() => setChosen(target), 'selection')}
    style={({ pressed }) => ({ width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: !target ? 0.4 : pressed ? 0.75 : 1 })}>
    <BulsaSymbol name={direction === 'Previous' ? chevronLeft : Icons.chevron} size={20} tintColor={colors.accent} accessible={false} />
  </Pressable>;
  return <View style={{ gap: 12 }}>
    <View style={[ui.row, { justifyContent: 'space-between' }]}>
      <Text accessibilityRole="header" style={ui.heading}>{heading}</Text>
      {range.start !== current.start && <Pressable accessibilityRole="button" accessibilityLabel="Back to Today" onPress={withInteractionSound(() => setChosen(null), 'selection')} style={ui.back}><Text style={ui.backLabel}>Back to Today</Text></Pressable>}
    </View>
    <SegmentedControl label="Period" options={PERIODS} value={period} onChange={value => { setPeriod(value); setChosen(null); }} />
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
      {arrow('Previous', previous)}
      <Text accessibilityLiveRegion="polite" style={{ flexShrink: 1, textAlign: 'center', fontSize: 16, lineHeight: 24, fontWeight: '600', color: colors.text }}>{dateLabel}</Text>
      {arrow('Next', next)}
    </View>
    {result.value ? <View style={{ flexDirection: stackCards ? 'column' : 'row', gap: 12 }}>
      <SummaryCard label="Income" tone="income" amountCentavos={result.value.incomeCentavos} iconAbove={iconAbove} />
      <SummaryCard label="Expenses" tone="expense" amountCentavos={result.value.totalCentavos} iconAbove={iconAbove} />
    </View> : <Text style={ui.error}>{result.error}</Text>}
  </View>;
}
