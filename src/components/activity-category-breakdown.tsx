import { useMemo } from 'react';
import { Text, View } from 'react-native';
import type { Ledger } from '../types/wallet';
import { spendingStatistics } from '../lib/spending-statistics';
import { monthName } from '../lib/display-date';
import { formatCentavos } from '../lib/money';
import { useCurrentDate } from '../hooks/use-current-date';
import { useUI } from './bulsa-form';

export function ActivityCategoryBreakdown({ data, month, walletId }: { data: Ledger; month: string; walletId?: string }) {
  const ui = useUI();
  const today = useCurrentDate();
  const selectedMonth = month || today.slice(0, 7);
  const result = useMemo(() => {
    try {
      return { value: spendingStatistics(data, `${selectedMonth}-01`, 'month', walletId), error: '' };
    } catch (cause) {
      return { value: null, error: cause instanceof Error ? cause.message : 'Could not calculate category spending.' };
    }
  }, [data, selectedMonth, walletId]);
  let label = selectedMonth;
  try { label = monthName(selectedMonth); } catch { /* Keep a safe fallback in the heading. */ }

  return <View style={[ui.card, { gap: 8 }]}>
    <View style={[ui.row, { justifyContent: 'space-between', alignItems: 'baseline' }]}>
      <Text accessibilityRole="header" style={ui.heading}>Spending by Category</Text>
      <Text style={ui.caption}>{label}</Text>
    </View>
    {result.value ? <>
      {result.value.categories.length ? result.value.categories.map(row =>
        <View key={row.category} style={[ui.row, { justifyContent: 'space-between' }]}>
          <Text style={[ui.body, { flexShrink: 1 }]}>{row.category}</Text>
          <Text style={ui.body}>{formatCentavos(row.amountCentavos)}</Text>
        </View>,
      ) : <Text style={ui.caption}>No expenses in {label}.</Text>}
      <Text style={ui.caption}>Expenses only. Transfers and balance corrections are excluded.</Text>
    </> : <Text accessibilityLiveRegion="polite" style={ui.error}>{result.error}</Text>}
  </View>;
}
