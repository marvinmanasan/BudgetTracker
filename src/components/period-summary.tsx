import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useResponsive } from '../hooks/use-responsive';
import { columnWidth, estimateTextWidth, fitColumns, shouldStack } from '../lib/responsive';
import type { Ledger } from '../types/wallet';
import { spendingRange, spendingStatistics, shiftSpendingDate, type SpendingPeriod } from '../lib/spending-statistics';
import { readableDateRange } from '../lib/display-date';
import { useCurrentDate } from '../hooks/use-current-date';
import { useUI } from './bulsa-form';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { SummaryCard } from './summary-card';

export function PeriodSummary({ data }: { data: Ledger }) {
  const today = useCurrentDate(), ui = useUI();
  const { colors } = useBulsaTheme();
  const { fontScale, contentWidth } = useResponsive();
  // Day/Week/Month/Year: 4 across when "Month" fits each button, otherwise a 2×2 grid. Never scrolls off-screen.
  const segmentRow = contentWidth - 8;
  const segmentFit = fitColumns({ available: segmentRow, gap: 4, minItemWidth: estimateTextWidth('Month', 16, fontScale, true) + 16, max: 4 });
  const segmentColumns = segmentFit >= 4 ? 4 : segmentFit >= 2 ? 2 : 1;
  const segmentWidth = columnWidth(segmentRow, 4, segmentColumns);
  // Income/Expenses cards stack when two typical amounts cannot sit side by side. Amounts may shrink to 75%
  // to stay on one line (see SummaryCard), so the fit uses 75% of the amount width plus card padding.
  const amountWidth = estimateTextWidth('-₱1,000.00', 22, fontScale, true) * 0.75 + 32;
  const stackCards = shouldStack({ available: contentWidth, gap: 12, itemWidths: [amountWidth, amountWidth] });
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
  const dateLabel = readableDateRange(range.start, range.end);
  return <View style={{ gap: 12 }}>
    <View style={[ui.row, { justifyContent: 'space-between' }]}>
      <Text accessibilityRole="header" style={ui.heading}>{heading}</Text>
      {range.start !== current.start && <Pressable accessibilityRole="button" accessibilityLabel="Back to Today" onPress={() => setChosen(null)} style={ui.back}><Text style={ui.backLabel}>Back to Today</Text></Pressable>}
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', padding: 4, gap: 4, borderRadius: 16, backgroundColor: colors.soft }}>
      {(['day', 'week', 'month', 'year'] as const).map(value => <Pressable key={value} accessibilityRole="radio" accessibilityLabel={{ day: 'Day', week: 'Week', month: 'Month', year: 'Year' }[value]} accessibilityState={{ checked: period === value }}
        onPress={() => { setPeriod(value); setChosen(null); }}
        style={({ pressed }) => ({ width: segmentWidth, minHeight: 48, paddingHorizontal: 8, paddingVertical: 10, justifyContent: 'center', alignItems: 'center', borderRadius: 12, backgroundColor: period === value ? colors.accent : 'transparent', opacity: pressed ? 0.75 : 1 })}>
        <Text style={{ color: period === value ? colors.onAccent : colors.text, fontWeight: '600', fontSize: 16 }}>{value === 'day' ? 'Day' : value === 'week' ? 'Week' : value === 'month' ? 'Month' : 'Year'}</Text>
      </Pressable>)}
    </View>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Previous ${periodName}`} accessibilityState={{ disabled: !previous }} disabled={!previous} onPress={() => setChosen(previous)} style={[ui.choice, { minWidth: 48, alignItems: 'center', opacity: previous ? 1 : 0.4 }]}><Text accessible={false} style={ui.heading}>‹</Text></Pressable>
      <Text accessibilityLiveRegion="polite" style={[ui.body, { flex: 1, textAlign: 'center', fontWeight: '500' }]}>{dateLabel}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Next ${periodName}`} accessibilityState={{ disabled: !next }} disabled={!next} onPress={() => setChosen(next)} style={[ui.choice, { minWidth: 48, alignItems: 'center', opacity: next ? 1 : 0.4 }]}><Text accessible={false} style={ui.heading}>›</Text></Pressable>
    </View>
    {result.value ? <>
      <View style={{ flexDirection: stackCards ? 'column' : 'row', gap: 12 }}>
        <SummaryCard label="Income" tone="income" amountCentavos={result.value.incomeCentavos} />
        <SummaryCard label="Expenses" tone="expense" amountCentavos={result.value.totalCentavos} />
      </View>
    </> : <Text style={ui.error}>{result.error}</Text>}
  </View>;
}
