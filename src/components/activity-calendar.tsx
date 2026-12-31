import { memo, useCallback, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useCategoryIcons } from '../hooks/use-category-icons';
import { useCurrentDate } from '../hooks/use-current-date';
import { useResponsive } from '../hooks/use-responsive';
import type { ActivitySection } from '../lib/activity';
import { shortDay, weekdayName } from '../lib/day-names';
import { monthName, readableDateRange, shiftMonth } from '../lib/display-date';
import { formatCentavos } from '../lib/money';
import { calendarWeeks, lastMonth, openingDay, smallAmount, type CalendarDay } from '../lib/month-calendar';
import { withInteractionSound } from '../services/feedback';
import { RoundArrow } from './activity-parts';
import { RecordRow } from './activity-row';
import { useUI } from './bulsa-form';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// Memoized, so a tap redraws the day that was chosen and the day that is chosen now, not the whole month.
// signs: large text has no room for the figures, so a day shows only what it has, − or +.
const Day = memo(function Day({ date, spent, income, empty, today, selected, signs, onPick }: {
  date: string; spent: number; income: number; empty: boolean; today: boolean; selected: boolean; signs: boolean; onPick: (date: string) => void;
}) {
  const { colors: C } = useBulsaLook();
  const small = { fontSize: 12, lineHeight: 15, fontVariant: ['tabular-nums' as const] } as const;
  const ink = selected ? C.onPrimary : C.text, spentInk = selected ? C.onPrimary : C.muted, incomeInk = selected ? C.onPrimary : C.income;
  return <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled: empty }} disabled={empty} onPress={withInteractionSound(() => onPick(date), 'selection')}
    accessibilityLabel={`${weekdayName(date)}, ${readableDateRange(date, date)}, spent ${formatCentavos(spent)}${income ? `, income ${formatCentavos(income)}` : ''}`}
    style={({ pressed }) => ({ flex: 1, minHeight: 50, marginHorizontal: 1, paddingVertical: 3, borderRadius: 14, alignItems: 'center', backgroundColor: selected ? C.primary : 'transparent', opacity: empty ? 0.45 : pressed ? 0.65 : 1 })}>
    <Text style={{ fontSize: 15, lineHeight: 20, fontWeight: today ? '700' : '600', color: ink }}>{Number(date.slice(8, 10))}</Text>
    {signs ? <Text numberOfLines={1} style={{ fontSize: 16, lineHeight: 20, fontWeight: '700' }}>{!!spent && <Text style={{ color: spentInk }}>−</Text>}{!!spent && !!income && ' '}{!!income && <Text style={{ color: incomeInk }}>+</Text>}</Text> : <>
      {!!spent && <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[small, { color: spentInk }]}>−{smallAmount(spent)}</Text>}
      {!!income && <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[small, { fontWeight: '600', color: incomeInk }]}>+{smallAmount(income)}</Text>}
    </>}
  </Pressable>;
});

/** One month, day by day, and the records of the chosen day under it. */
export const ActivityCalendar = memo(function ActivityCalendar({ sections, onOpen }: { sections: ActivitySection[]; onOpen: (key: string) => void }) {
  const ui = useUI(), today = useCurrentDate(), { colors: C } = useBulsaLook(), { symbolFor } = useCategoryIcons(), signs = useResponsive().fontScale > 1.3;
  // Empty until something is chosen, so the calendar moves on by itself after midnight.
  const [chosenMonth, setChosenMonth] = useState(''), [chosenDay, setChosenDay] = useState('');
  const month = chosenMonth || today.slice(0, 7), last = lastMonth(sections, today);
  const day = chosenDay || openingDay(sections, month, today);
  const weeks = useMemo(() => calendarWeeks(sections, month, today), [sections, month, today]);
  const records = useMemo(() => sections.find(section => section.date === day)?.data ?? [], [sections, day]);
  const chosen = weeks.flat().find((cell): cell is CalendarDay => cell?.date === day);
  const totals = [chosen?.spentCentavos && `${formatCentavos(chosen.spentCentavos)} spent`, chosen?.incomeCentavos && `${formatCentavos(chosen.incomeCentavos)} income`].filter(Boolean).join(' · ');
  const pick = useCallback((date: string) => setChosenDay(date), []);
  const show = (next: string) => { setChosenMonth(next === today.slice(0, 7) ? '' : next); setChosenDay(''); };
  return <View style={{ gap: 16 }}>
    <View style={[ui.card, { gap: 12 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <RoundArrow label="Previous Month" sound="selection" disabled={month === '0001-01'} onPress={() => show(shiftMonth(month, -1))} />
        <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={{ flexShrink: 1, textAlign: 'center', fontSize: 17, lineHeight: 24, fontWeight: '600', color: C.text }}>{monthName(month)}</Text>
        <RoundArrow later label="Next Month" sound="selection" disabled={month >= last} onPress={() => show(shiftMonth(month, 1))} />
      </View>
      {/* The days reach closer to the edge than the arrows, so an amount has room. */}
      <View style={{ gap: 4, marginHorizontal: -8 }}>
        <View style={{ flexDirection: 'row' }} importantForAccessibility="no-hide-descendants">
          {WEEKDAYS.map(name => <Text key={name} style={{ flex: 1, textAlign: 'center', fontSize: 13, lineHeight: 18, fontWeight: '500', color: C.muted }}>{signs ? name[0] : name}</Text>)}
        </View>
        {weeks.map((week, row) => <View key={row} style={{ flexDirection: 'row' }}>
          {week.map((cell, column) => cell
            ? <Day key={column} date={cell.date} spent={cell.spentCentavos} income={cell.incomeCentavos} empty={cell.empty} today={cell.date === today} selected={cell.date === day} signs={signs} onPick={pick} />
            : <View key={column} style={{ flex: 1 }} />)}
        </View>)}
      </View>
      {/* The signs alone need a word. */}
      {signs && <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 }}>
        <Text style={ui.caption}>− Spent</Text>
        <Text style={ui.caption}><Text style={{ color: C.income, fontWeight: '700' }}>+</Text> Income</Text>
      </View>}
    </View>
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 }}>
        <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={{ fontSize: 15, lineHeight: 20, fontWeight: '600', color: C.text }}>{shortDay(day, today)}</Text>
        <Text style={[ui.caption, { flexShrink: 1 }]}>{totals || 'Nothing spent'}</Text>
      </View>
      <View style={[ui.card, { paddingVertical: 5, gap: 0 }]}>
        {records.map((item, index) => <RecordRow key={item.key} bare item={item} first={index === 0} last={index === records.length - 1} selecting={false} selected={false} blocked={false} symbolFor={symbolFor} onOpen={onOpen} />)}
        {!records.length && <Text style={[ui.body, { color: C.muted, paddingVertical: 20 }]}>No records on this day.</Text>}
      </View>
    </View>
  </View>;
});
