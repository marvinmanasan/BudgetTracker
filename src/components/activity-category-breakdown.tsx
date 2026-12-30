import { withInteractionSound } from '../services/feedback';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { Ledger } from '../types/wallet';
import { spendingStatistics } from '../lib/spending-statistics';
import { monthName } from '../lib/display-date';
import { formatCentavos, percentLabel } from '../lib/money';
import { useCurrentDate } from '../hooks/use-current-date';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useCategoryIcons } from '../hooks/use-category-icons';
import { BulsaSymbol } from './bulsa-symbol';
import { chipColors, IconTile, type SymbolName } from './bulsa-ui';
import { useUI } from './bulsa-form';
import { displayText } from '../constants/type';

const collapseIcon: SymbolName = { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' };
const expandIcon: SymbolName = { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' };

// Long months would push the records off the screen, so the card starts with the largest categories.
const TOP = 5;

// Collapsible "Spending · {Month}" card: expenses only, per category, with a bar sized against the largest
// and its share of the month. Tapping a category lists its records; tapping it again shows all.
// period: totals that were worked out already (Activity's Summary), under a plain heading and always open.
export function ActivityCategoryBreakdown({ data, month = '', walletId, selected, onSelect, period }: {
  period?: { totalCentavos: number; categories: { category: string; amountCentavos: number }[]; name: string };
  data: Ledger; month?: string; walletId?: string; selected?: string; onSelect?: (category: string | undefined, month: string) => void;
}) {
  const ui = useUI();
  const { colors: C, dark } = useBulsaLook();
  const { symbolFor } = useCategoryIcons();
  const today = useCurrentDate();
  const [opened, setOpen] = useState(true), open = opened || !!period;
  const [all, setAll] = useState(false);
  const selectedMonth = month || today.slice(0, 7);
  const result = useMemo(() => {
    if (period) return { value: period, error: '' };
    try {
      return { value: spendingStatistics(data, `${selectedMonth}-01`, 'month', walletId), error: '' };
    } catch (cause) {
      return { value: null, error: cause instanceof Error ? cause.message : 'Could not calculate category spending.' };
    }
  }, [data, selectedMonth, walletId, period]);
  let label = selectedMonth;
  try { label = monthName(selectedMonth); } catch { /* Keep a safe fallback in the heading. */ }
  // Same year as today: the month name is enough ("December"); other years keep the year.
  const short = selectedMonth.slice(0, 4) === today.slice(0, 4) ? label.split(' ')[0] : label;
  const largest = result.value?.categories.reduce((max, row) => Math.max(max, row.amountCentavos), 0) ?? 0;
  const categories = result.value?.categories ?? [];
  const total = result.value?.totalCentavos ?? 0;
  // A chosen category stays visible even when it is not one of the largest.
  const rows = all || categories.length <= TOP + 1 ? categories : categories.filter((row, index) => index < TOP || row.category === selected);

  return <View style={[ui.card, { paddingHorizontal: 16, paddingVertical: 0, paddingTop: 4, paddingBottom: open ? 8 : 4, gap: 0 }]}>
    {period ? <View style={{ minHeight: 48, justifyContent: 'center' }}><Text accessibilityRole="header" style={ui.heading}>Spending by category</Text></View>
      : <Pressable accessibilityRole="button" accessibilityLabel={`Spending, ${label}`} accessibilityState={{ expanded: open }} onPress={withInteractionSound(() => setOpen(value => !value), 'toggle')}
      style={({ pressed }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, opacity: pressed ? 0.75 : 1 })}>
      <Text accessibilityRole="header" style={[ui.heading, { flexShrink: 1 }]}>{`Spending · ${short}`}</Text>
      <BulsaSymbol name={open ? collapseIcon : expandIcon} size={20} tintColor={C.accent} accessible={false} />
    </Pressable>}
    {open && (result.value ? <>
      {categories.length ? <View>
        {rows.map(row => {
          const on = row.category === selected, share = percentLabel(row.amountCentavos, total), icon = symbolFor(row.category);
          return <Pressable key={row.category} accessibilityRole="button" accessibilityState={{ selected: on }}
            accessibilityLabel={`${row.category}, ${formatCentavos(row.amountCentavos)}, ${share} of spending`}
            accessibilityHint={on ? 'Shows all records again' : 'Lists only these records'}
            disabled={!onSelect} onPress={withInteractionSound(() => onSelect?.(on ? undefined : row.category, selectedMonth), 'selection')}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, marginHorizontal: -8, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 16, backgroundColor: on ? C.selected : pressed ? C.track : 'transparent' })}>
            <IconTile icon={icon} />
            {/* The bar has the row's full width in every row, so bar lengths compare truthfully. */}
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 }}>
                <Text style={{ fontSize: 16, lineHeight: 24, fontWeight: '500', color: C.text, flexShrink: 1 }}>{row.category}</Text>
                <Text style={{ fontSize: 14, lineHeight: 20, color: on ? C.text : C.muted }}>{share}</Text>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ marginLeft: 'auto', ...displayText(C, 16, 24), color: C.text, flexShrink: 1 }}>{formatCentavos(row.amountCentavos)}</Text>
              </View>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: on ? C.surface : C.track, overflow: 'hidden' }}>
                <View style={{ height: 8, borderRadius: 4, backgroundColor: chipColors(C, dark, icon.hue).ink, width: `${largest > 0 ? Math.max(2, Math.round(row.amountCentavos / largest * 100)) : 0}%` }} />
              </View>
            </View>
          </Pressable>;
        })}
        {categories.length > TOP + 1 && <Pressable accessibilityRole="button" accessibilityState={{ expanded: all }} onPress={withInteractionSound(() => setAll(value => !value), 'toggle')}
          style={({ pressed }) => ({ minHeight: 48, alignSelf: 'flex-start', justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
          <Text style={{ fontSize: 16, lineHeight: 24, fontWeight: '600', color: C.accent }}>{all ? 'Show less' : `Show all ${categories.length} categories`}</Text>
        </Pressable>}
      </View> : <Text style={ui.caption}>{period ? `No expenses ${period.name}.` : `No expenses in ${label}.`}</Text>}
    </> : <Text accessibilityLiveRegion="polite" style={ui.error}>{result.error}</Text>)}
  </View>;
}
