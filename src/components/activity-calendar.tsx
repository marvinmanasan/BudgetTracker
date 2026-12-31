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
import { RecordRow } from './activity-row';
import { useUI } from './bulsa-form';
import { BulsaSymbol } from './bulsa-symbol';

const EARLIER = { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' } as const;
const LATER = { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' } as const;
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function MonthArrow({ later = false, disabled, onPress }: { later?: boolean; disabled: boolean; onPress: () => void }) {
  const { colors: C } = useBulsaLook();
  return <Pressable accessibilityRole="button" accessibilityLabel={later ? 'Next Month' : 'Previous Month'} accessibilityState={{ disabled }} disabled={disabled} onPress={withInteractionSound(onPress, 'selection')}
    style={({ pressed }) => ({ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : pressed ? 0.65 : 1 })}>
    <BulsaSymbol name={later ? LATER : EARLIER} size={20} tintColor={C.accent} accessible={false} />
  </Pressable>;
}

// Memoized, so a tap redraws the day that was chosen and the day that is chosen now, not the whole month.
// signs: large text has no room for the figures, so a day shows only what it has, − or +.
const Day = memo(function Day({ date, spent, income, empty, today, selected, signs, onPick }: {
  date: string; spent: number; income: number; empty: boolean; today: boolean; selected: boolean; signs: boolean; onPick: (date: string) => void;
}) {
  const { colors: C } = useBulsaLook();
  const small = { fontSize: 12, lineHeight: 16, fontWeight: '600', fontVariant: ['tabular-nums' as const] } as const;
  return <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled: empty }} disabled={empty} onPress={withInteractionSound(() => onPick(date), 'selection')}
    accessibilityLabel={`${weekdayName(date)}, ${readableDateRange(date, date)}, spent ${formatCentavos(spent)}${income ? `, income ${formatCentavos(income)}` : ''}`}
    style={({ pressed }) => ({ flex: 1, minHeight: 60, paddingVertical: 4, borderRadius: 12, alignItems: 'center', backgroundColor: selected ? C.selected : 'transparent', opacity: empty ? 0.45 : pressed ? 0.65 : 1 })}>
    <Text style={{ fontSize: 14, lineHeight: 20, fontWeight: today || selected ? '700' : '500', color: C.text }}>{Number(date.slice(8, 10))}</Text>
    {signs ? <Text numberOfLines={1} style={{ fontSize: 16, lineHeight: 20, fontWeight: '700' }}>{!!spent && <Text style={{ color: C.warning }}>−</Text>}{!!spent && !!income && ' '}{!!income && <Text style={{ color: C.income }}>+</Text>}</Text> : <>
      {!!spent && <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[small, { color: C.warning }]}>−{smallAmount(spent)}</Text>}
      {!!income && <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[small, { color: C.income }]}>+{smallAmount(income)}</Text>}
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
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[ui.heading, { flexShrink: 1 }]}>{monthName(month)}</Text>
      <View style={{ flexDirection: 'row', marginTop: -12, marginRight: -14, marginBottom: -12 }}>
        <MonthArrow disabled={month === '0001-01'} onPress={() => show(shiftMonth(month, -1))} />
        <MonthArrow later disabled={month >= last} onPress={() => show(shiftMonth(month, 1))} />
      </View>
    </View>
    <View style={[ui.card, { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 4, gap: 8 }]}>
      <View style={{ flexDirection: 'row' }} importantForAccessibility="no-hide-descendants">
        {WEEKDAYS.map((name, index) => <Text key={index} style={{ flex: 1, textAlign: 'center', fontSize: 12, lineHeight: 20, fontWeight: '600', color: C.muted }}>{name}</Text>)}
      </View>
      <View style={{ gap: 4 }}>
        {weeks.map((week, row) => <View key={row} style={{ flexDirection: 'row' }}>
          {week.map((cell, column) => cell
            ? <Day key={column} date={cell.date} spent={cell.spentCentavos} income={cell.incomeCentavos} empty={cell.empty} today={cell.date === today} selected={cell.date === day} signs={signs} onPick={pick} />
            : <View key={column} style={{ flex: 1 }} />)}
        </View>)}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 36, borderTopWidth: 1, borderTopColor: C.track }}>
        <Text style={ui.caption}><Text style={{ color: C.warning, fontWeight: '700' }}>−</Text> Spent</Text>
        <Text style={ui.caption}><Text style={{ color: C.income, fontWeight: '700' }}>+</Text> Income</Text>
      </View>
    </View>
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 }}>
        <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[ui.caption, { fontWeight: '600' }]}>{shortDay(day, today)}</Text>
        <Text style={[ui.caption, { flexShrink: 1 }]}>{totals || 'Nothing spent'}</Text>
      </View>
      <View style={[ui.card, { paddingVertical: 0, gap: 0 }]}>
        {records.map((item, index) => <RecordRow key={item.key} bare item={item} first={index === 0} last={index === records.length - 1} selecting={false} selected={false} blocked={false} symbolFor={symbolFor} onOpen={onOpen} />)}
        {!records.length && <Text style={[ui.body, { color: C.muted, paddingVertical: 20 }]}>No records on this day.</Text>}
      </View>
    </View>
  </View>;
});
