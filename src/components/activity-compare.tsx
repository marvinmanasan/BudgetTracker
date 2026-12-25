import { memo, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { displayText } from '../constants/type';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useCategoryIcons } from '../hooks/use-category-icons';
import { useCurrentDate } from '../hooks/use-current-date';
import { useResponsive } from '../hooks/use-responsive';
import { monthName } from '../lib/display-date';
import { formatCentavos, shortPesos } from '../lib/money';
import { comparableMonths, compareMonths, type CategoryChange } from '../lib/month-compare';
import { estimateTextWidth } from '../lib/responsive';
import { withInteractionSound } from '../services/feedback';
import type { Ledger } from '../types/wallet';
import { useUI } from './bulsa-form';
import { chipColors, Icons, IconTile, type SymbolName } from './bulsa-ui';
import { RowLine } from './flow-parts';

const nameOf = (month: string) => monthName(month).split(' ')[0];
const change = (difference: number, same: string) => !difference ? same : `${shortPesos(Math.abs(difference))} ${difference > 0 ? 'more' : 'less'}`;

function MonthChoice({ month, selected, onPress }: { month: string; selected: boolean; onPress: () => void }) {
  const { colors: C } = useBulsaLook();
  return <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={monthName(month)} onPress={withInteractionSound(onPress, 'selection')}
    style={({ pressed }) => ({ minHeight: 48, justifyContent: 'center', paddingVertical: 6, paddingHorizontal: 14, borderRadius: 16, borderWidth: 2, borderColor: selected ? C.accent : C.ring, backgroundColor: selected ? C.selected : C.surface, opacity: pressed ? 0.75 : 1 })}>
    <Text style={{ fontSize: 16, lineHeight: 24, fontWeight: '600', color: C.text }}>{nameOf(month)}</Text>
  </Pressable>;
}

function TotalCard({ title, icon, tone, centavos, note }: { title: string; icon: SymbolName; tone: 'income' | 'warning'; centavos: number; note: string }) {
  const ui = useUI(), { colors: C } = useBulsaLook(), { fontScale } = useResponsive();
  return <View style={[ui.card, { gap: 8, flexGrow: 1, flexShrink: 1, flexBasis: 140 * Math.max(1, fontScale), minWidth: 0 }]}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><IconTile icon={icon} tone={tone} size={32} /><Text style={[ui.caption, { flexShrink: 1 }]}>{title}</Text></View>
    <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ ...displayText(C, 20, 28), color: tone === 'income' ? C.income : C.warning }}>{formatCentavos(centavos)}</Text>
    <Text style={ui.caption}>{note}</Text>
  </View>;
}

function Bar({ centavos, largest, color, outlined = false, amountWidth }: { centavos: number; largest: number; color: string; outlined?: boolean; amountWidth: number }) {
  const { colors: C } = useBulsaLook();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
    <View style={{ flex: 1, height: 8 }}>
      {centavos > 0 && <View style={{ width: `${Math.max(3, Math.round(centavos / largest * 100))}%`, height: 8, borderRadius: 4, borderColor: color, borderWidth: outlined ? 2 : 0, backgroundColor: outlined ? 'transparent' : color }} />}
    </View>
    <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ width: amountWidth, textAlign: 'right', fontSize: 14, lineHeight: 20, fontWeight: outlined ? '400' : '600', color: outlined ? C.muted : C.text, fontVariant: ['tabular-nums'] }}>{formatCentavos(centavos)}</Text>
  </View>;
}

function Legend({ name, outlined = false }: { name: string; outlined?: boolean }) {
  const ui = useUI(), { colors: C } = useBulsaLook();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
    <View style={{ width: 16, height: 8, borderRadius: 4, borderColor: C.text, borderWidth: outlined ? 2 : 0, backgroundColor: outlined ? 'transparent' : C.text }} />
    <Text style={ui.caption}>{name.slice(0, 3)}</Text>
  </View>;
}

/** This month so far beside the same days of one of the two months before it. */
export const ActivityCompare = memo(function ActivityCompare({ data }: { data: Ledger }) {
  const ui = useUI(), today = useCurrentDate(), { colors: C, dark } = useBulsaLook(), { symbolFor } = useCategoryIcons(), { fontScale, contentWidth } = useResponsive();
  const months = comparableMonths(today), [choice, setChoice] = useState(0);
  const other = months[choice] ?? months[0], now = nameOf(today), then = other ? nameOf(other) : '';
  const result = useMemo(() => {
    try { return { value: other ? compareMonths(data, today, other) : null, error: '' }; }
    catch (cause) { return { value: null, error: cause instanceof Error ? cause.message : 'Could not compare these months.' }; }
  }, [data, today, other]);
  if (!result.value) return <Text accessibilityLiveRegion="polite" style={ui.error}>{result.error || 'There is no earlier month to compare with.'}</Text>;
  const { days, now: mine, then: theirs, categories } = result.value;
  const largest = categories.reduce((max, row) => Math.max(max, row.nowCentavos, row.thenCentavos), 0);
  // One width for every amount, so all bars have the same room and their lengths compare truthfully.
  const amountWidth = Math.min(contentWidth * 0.35, Math.max(78, estimateTextWidth(formatCentavos(largest), 14, fontScale, true)));
  const row = ({ category, nowCentavos, thenCentavos }: CategoryChange, index: number) => {
    const icon = symbolFor(category), color = chipColors(C, dark, icon.hue).ink, difference = nowCentavos - thenCentavos, said = change(difference, 'Same');
    return <View key={category} accessible accessibilityLabel={`${category}, ${now} ${formatCentavos(nowCentavos)}, ${then} ${formatCentavos(thenCentavos)}, ${said}`} style={{ flexDirection: 'row', gap: 12, paddingVertical: 12 }}>
      {index > 0 && <RowLine />}
      <IconTile icon={icon} />
      <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8 }}>
          <Text style={{ fontSize: 16, lineHeight: 24, fontWeight: '600', color: C.text, flexShrink: 1 }}>{category}</Text>
          {theirs && <Text style={{ fontSize: 14, lineHeight: 20, fontWeight: '600', color: difference > 0 ? C.warning : C.income }}>{said}</Text>}
        </View>
        <Bar centavos={nowCentavos} largest={largest} color={color} amountWidth={amountWidth} />
        <Bar outlined centavos={thenCentavos} largest={largest} color={color} amountWidth={amountWidth} />
      </View>
    </View>;
  };
  const note = (difference: number) => theirs ? change(difference, `Same as ${then}`) : 'Nothing recorded then';
  return <View style={{ gap: 16 }}>
    <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={ui.heading}>{now} compared with</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Compare with" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {months.map((month, index) => <MonthChoice key={month} month={month} selected={month === other} onPress={() => setChoice(index)} />)}
      </View>
      <Text accessibilityLiveRegion="polite" style={ui.caption}>{theirs ? days : `Nothing was recorded on these days of ${then}, so there is nothing to compare with.`}</Text>
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      <TotalCard title="Income" icon={Icons.income} tone="income" centavos={mine.incomeCentavos} note={note(mine.incomeCentavos - (theirs?.incomeCentavos ?? 0))} />
      <TotalCard title="Expenses" icon={Icons.expense} tone="warning" centavos={mine.spentCentavos} note={note(mine.spentCentavos - (theirs?.spentCentavos ?? 0))} />
    </View>
    <View style={[ui.card, { paddingVertical: 4, gap: 0 }]}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', justifyContent: 'space-between', columnGap: 12, minHeight: 48 }}>
        <Text accessibilityRole="header" style={ui.heading}>Categories</Text>
        <View style={{ flexDirection: 'row', gap: 12 }}><Legend name={now} /><Legend outlined name={then} /></View>
      </View>
      {categories.map(row)}
      {!categories.length && <Text style={[ui.body, { color: C.muted, paddingBottom: 12 }]}>No expenses to compare yet.</Text>}
    </View>
  </View>;
});
