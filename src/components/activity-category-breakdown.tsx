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

// Collapsible "Spending · {Month}" card: expenses only, per category, with one bar of their
// shares of the month. Tapping a category lists its records; tapping it again shows all.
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
  const categories = result.value?.categories ?? [];
  const total = result.value?.totalCentavos ?? 0;
  // A chosen category stays visible even when it is not one of the largest.
  const rows = all || categories.length <= TOP + 1 ? categories : categories.filter((row, index) => index < TOP || row.category === selected);
  const stack = categories.length <= TOP + 1 ? categories : categories.slice(0, TOP), rest = total - stack.reduce((sum, row) => sum + row.amountCentavos, 0);
  const card = <View style={[ui.card, { paddingVertical: open ? 14 : 4, gap: 0 }]}>
    {!period && <Pressable accessibilityRole="button" accessibilityLabel={`Spending, ${label}`} accessibilityState={{ expanded: open }} onPress={withInteractionSound(() => setOpen(value => !value), 'toggle')}
      style={({ pressed }) => ({ minHeight: 48, marginTop: open ? -10 : 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, opacity: pressed ? 0.75 : 1 })}>
      <Text accessibilityRole="header" style={[ui.heading, { flexShrink: 1 }]}>{`Spending · ${short}`}</Text>
      <BulsaSymbol name={open ? collapseIcon : expandIcon} size={20} tintColor={C.accent} accessible={false} />
    </Pressable>}
    {open && (result.value ? <>
      {categories.length ? <View>
        {/* Each piece is as long as its share. The rows say the numbers. */}
        <View accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ flexDirection: 'row', gap: 3, height: 16, marginTop: 4, marginBottom: 4, borderRadius: 8, overflow: 'hidden' }}>
          {stack.map(row => <View key={row.category} style={{ flexGrow: row.amountCentavos / total, flexBasis: 0, minWidth: 4, borderRadius: 3, backgroundColor: chipColors(C, dark, symbolFor(row.category).hue).ink }} />)}
          {rest > 0 && <View style={{ flexGrow: rest / total, flexBasis: 0, minWidth: 4, borderRadius: 3, backgroundColor: C.outline }} />}
        </View>
        {rows.map((row, index) => {
          const on = row.category === selected, share = percentLabel(row.amountCentavos, total);
          return <Pressable key={row.category} accessibilityRole="button" accessibilityState={{ selected: on }}
            accessibilityLabel={`${row.category}, ${formatCentavos(row.amountCentavos)}, ${share} of spending`}
            accessibilityHint={on ? 'Shows all records again' : 'Lists only these records'}
            disabled={!onSelect} onPress={withInteractionSound(() => onSelect?.(on ? undefined : row.category, selectedMonth), 'selection')}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, marginHorizontal: -8, paddingHorizontal: 8, paddingVertical: 8, borderRadius: 16, backgroundColor: on ? C.selected : pressed ? C.track : 'transparent' })}>
            {index > 0 && <View style={{ position: 'absolute', top: 0, left: 8, right: 8, height: 1, backgroundColor: C.track }} />}
            <IconTile icon={symbolFor(row.category)} size={42} />
            {/* A long name or large text sends the amount to its own line. */}
            <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 }}>
              <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '600', color: C.text, flexShrink: 1 }}>{row.category}</Text>
              <View style={{ marginLeft: 'auto', maxWidth: '100%', alignItems: 'flex-end' }}>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ ...displayText(C, 16, 22), color: C.text }}>{formatCentavos(row.amountCentavos)}</Text>
                <Text style={{ fontSize: 14, lineHeight: 19, color: on ? C.text : C.muted }}>{share}</Text>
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
  return period ? <View style={{ gap: 10 }}><Text accessibilityRole="header" style={ui.heading}>Spending by category</Text>{card}</View> : card;
}
