import { memo, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { displayText } from '../constants/type';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useCurrentDate } from '../hooks/use-current-date';
import { useResponsive } from '../hooks/use-responsive';
import { monthName } from '../lib/display-date';
import { formatCentavos, shortPesos } from '../lib/money';
import { comparableMonths, compareMonths, type CategoryChange } from '../lib/month-compare';
import type { Ledger } from '../types/wallet';
import { ChoicePill } from './activity-parts';
import { useUI } from './bulsa-form';

const nameOf = (month: string) => monthName(month).split(' ')[0];
const change = (difference: number, same: string) => !difference ? same : `${shortPesos(Math.abs(difference))} ${difference > 0 ? 'more' : 'less'}`;

const MonthChoice = ({ month, selected, onPress }: { month: string; selected: boolean; onPress: () => void }) =>
  <ChoicePill raised sound="selection" label={nameOf(month)} accessibilityLabel={monthName(month)} selected={selected} onPress={onPress} />;

/** better: the change is good news (true), bad news (false), or there is none. */
function TotalCard({ title, centavos, note, better }: { title: string; centavos: number; note: string; better?: boolean }) {
  const ui = useUI(), { colors: C } = useBulsaLook(), { fontScale } = useResponsive();
  return <View style={[ui.card, { gap: 2, flexGrow: 1, flexShrink: 1, flexBasis: 130 * Math.max(1, fontScale), minWidth: 0 }]}>
    <Text style={ui.caption}>{title}</Text>
    <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ ...displayText(C, 18, 26), color: C.text }}>{formatCentavos(centavos)}</Text>
    <Text style={[ui.caption, better !== undefined && { fontWeight: '600', color: better ? C.income : C.warning }]}>{note}</Text>
  </View>;
}

function Bar({ centavos, largest, color }: { centavos: number; largest: number; color: string }) {
  return <View style={{ height: 9 }}>
    {centavos > 0 && <View style={{ width: `${Math.max(3, Math.round(centavos / largest * 100))}%`, height: 9, borderRadius: 5, backgroundColor: color }} />}
  </View>;
}

function Legend({ name, color }: { name: string; color: string }) {
  const ui = useUI(), { colors: C } = useBulsaLook();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
    <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: color }} />
    <Text style={[ui.caption, { fontWeight: '500', color: C.text }]}>{name}</Text>
  </View>;
}

// Two texts at the two ends of a line, or under each other when both do not fit.
const pair = { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 12 } as const;
/** One category: both months as bars, with their amounts under them. compared: the earlier month has records. */
function CategoryRow({ row: { category, nowCentavos, thenCentavos }, now, then, largest, compared }: { row: CategoryChange; now: string; then: string; largest: number; compared: boolean }) {
  const { colors: C } = useBulsaLook();
  const difference = nowCentavos - thenCentavos, said = change(difference, 'Same');
  return <View accessible accessibilityLabel={`${category}, ${now} ${formatCentavos(nowCentavos)}, ${then} ${formatCentavos(thenCentavos)}, ${said}`} style={{ gap: 6, paddingVertical: 12 }}>
    <View style={pair}>
      <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '600', color: C.text, flexShrink: 1 }}>{category}</Text>
      {compared && <Text style={{ fontSize: 14, lineHeight: 20, fontWeight: '600', color: !difference ? C.muted : difference > 0 ? C.warning : C.income }}>{said}</Text>}
    </View>
    <Bar centavos={nowCentavos} largest={largest} color={C.accent} />
    <Bar centavos={thenCentavos} largest={largest} color={C.outline} />
    <View style={pair}>
      <Text style={{ fontSize: 14, lineHeight: 20, fontWeight: '500', color: C.text, fontVariant: ['tabular-nums'] }}>{formatCentavos(nowCentavos)}</Text>
      <Text style={{ marginLeft: 'auto', fontSize: 14, lineHeight: 20, color: C.muted, fontVariant: ['tabular-nums'] }}>{formatCentavos(thenCentavos)}</Text>
    </View>
  </View>;
}

/** This month so far beside the same days of one of the two months before it. */
export const ActivityCompare = memo(function ActivityCompare({ data }: { data: Ledger }) {
  const ui = useUI(), today = useCurrentDate(), { colors: C } = useBulsaLook();
  const months = useMemo(() => comparableMonths(today), [today]), [choice, setChoice] = useState(0);
  const other = months[choice] ?? months[0], now = nameOf(today), then = other ? nameOf(other) : '';
  const result = useMemo(() => {
    try { return { value: other ? compareMonths(data, today, other) : null, error: '' }; }
    catch (cause) { return { value: null, error: cause instanceof Error ? cause.message : 'Could not compare these months.' }; }
  }, [data, today, other]);
  if (!result.value) return <Text accessibilityLiveRegion="polite" style={ui.error}>{result.error || 'There is no earlier month to compare with.'}</Text>;
  const { days, now: mine, then: theirs, categories } = result.value;
  const largest = categories.reduce((max, row) => Math.max(max, row.nowCentavos, row.thenCentavos), 0);
  const note = (difference: number) => theirs ? change(difference, `Same as ${then}`) : 'Nothing recorded then';
  const earned = mine.incomeCentavos - (theirs?.incomeCentavos ?? 0), spent = mine.spentCentavos - (theirs?.spentCentavos ?? 0);
  return <View style={{ gap: 16 }}>
    <View style={{ gap: 10 }}>
      <Text accessibilityRole="header" style={ui.heading}>{now} compared with</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Compare with" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {months.map((month, index) => <MonthChoice key={month} month={month} selected={month === other} onPress={() => setChoice(index)} />)}
      </View>
      <Text accessibilityLiveRegion="polite" style={ui.caption}>{theirs ? days : `Nothing was recorded on these days of ${then}, so there is nothing to compare with.`}</Text>
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      <TotalCard title="Expenses" centavos={mine.spentCentavos} note={note(spent)} better={theirs && spent ? spent < 0 : undefined} />
      <TotalCard title="Income" centavos={mine.incomeCentavos} note={note(earned)} better={theirs && earned ? earned > 0 : undefined} />
    </View>
    <View style={{ gap: 10 }}>
      <View style={[pair, { alignItems: 'center', rowGap: 4 }]}>
        <Text accessibilityRole="header" style={ui.heading}>Categories</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 }}><Legend name={now} color={C.accent} /><Legend name={then} color={C.outline} /></View>
      </View>
      <View style={[ui.card, { paddingVertical: 6, gap: 0 }]}>
        {categories.map(row => <CategoryRow key={row.category} row={row} now={now} then={then} largest={largest} compared={!!theirs} />)}
        {!categories.length && <Text style={[ui.body, { color: C.muted, paddingVertical: 12 }]}>No expenses to compare yet.</Text>}
      </View>
    </View>
  </View>;
});
