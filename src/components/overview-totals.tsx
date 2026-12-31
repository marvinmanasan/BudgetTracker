import { memo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Ledger } from '../types/wallet';
import { SectionTop } from './overview-parts';
import { PeriodSummary, type SummaryPeriod } from './period-summary';

/** Expenses and income of a day, week, month or year, as in Activity's Summary. Its dates are its own. */
export const OverviewTotals = memo(function OverviewTotals({ data }: { data: Ledger }) {
  const [value, setValue] = useState<SummaryPeriod>({ period: 'month', chosen: null });
  return <View style={styles.section}>
    <SectionTop title="Expenses and income" />
    <PeriodSummary data={data} value={value} onChange={setValue} />
  </View>;
});

const styles = StyleSheet.create({ section: { gap: 10 } });
