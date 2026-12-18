import { withInteractionSound } from '../services/feedback';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { Ledger } from '../types/wallet';
import { spendingStatistics } from '../lib/spending-statistics';
import { monthName } from '../lib/display-date';
import { formatCentavos } from '../lib/money';
import { useCurrentDate } from '../hooks/use-current-date';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useCategoryIcons } from '../hooks/use-category-icons';
import { BulsaSymbol } from './bulsa-symbol';
import { IconTile, type SymbolName } from './bulsa-ui';
import { useUI } from './bulsa-form';

const collapseIcon: SymbolName = { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' };
const expandIcon: SymbolName = { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' };

// Collapsible "Spending · {Month}" card: expenses only, per category, with a bar sized against the largest.
export function ActivityCategoryBreakdown({ data, month, walletId }: { data: Ledger; month: string; walletId?: string }) {
  const ui = useUI();
  const { colors: C } = useBulsaTheme();
  const { symbolFor } = useCategoryIcons();
  const today = useCurrentDate();
  const [open, setOpen] = useState(true);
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
  // Same year as today: the month name is enough ("December"); other years keep the year.
  const short = selectedMonth.slice(0, 4) === today.slice(0, 4) ? label.split(' ')[0] : label;
  const largest = result.value?.categories.reduce((max, row) => Math.max(max, row.amountCentavos), 0) ?? 0;

  return <View style={{ backgroundColor: C.surface, borderRadius: 20, paddingHorizontal: 18, paddingTop: 4, paddingBottom: open ? 18 : 4, gap: 12 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Spending, ${label}`} accessibilityState={{ expanded: open }} onPress={withInteractionSound(() => setOpen(value => !value), 'toggle')}
      style={({ pressed }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, opacity: pressed ? 0.75 : 1 })}>
      <Text accessibilityRole="header" style={[ui.heading, { flexShrink: 1 }]}>{`Spending · ${short}`}</Text>
      <BulsaSymbol name={open ? collapseIcon : expandIcon} size={22} tintColor={C.accent} accessible={false} />
    </Pressable>
    {open && (result.value ? <>
      {result.value.categories.length ? result.value.categories.map(row =>
        <View key={row.category} accessible accessibilityLabel={`${row.category}, ${formatCentavos(row.amountCentavos)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <IconTile icon={symbolFor(row.category)} />
          <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
            <Text style={{ fontSize: 16, lineHeight: 20, fontWeight: '500', color: C.text }}>{row.category}</Text>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: C.track, overflow: 'hidden' }}>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: C.accent, width: `${largest > 0 ? Math.max(2, Math.round(row.amountCentavos / largest * 100)) : 0}%` }} />
            </View>
          </View>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ fontSize: 16, fontWeight: '600', color: C.text, flexShrink: 1, maxWidth: '45%' }}>{formatCentavos(row.amountCentavos)}</Text>
        </View>,
      ) : <Text style={ui.caption}>No expenses in {label}.</Text>}
    </> : <Text accessibilityLiveRegion="polite" style={ui.error}>{result.error}</Text>)}
  </View>;
}
