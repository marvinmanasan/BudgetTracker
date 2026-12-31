import { useIsFocused } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ReadState, RefreshError, useUI } from '../components/bulsa-form';
import { BulsaScreen } from '../components/bulsa-screen';
import { BulsaSymbol } from '../components/bulsa-symbol';
import { DaysButton } from '../components/days-button';
import { ScreenTop } from '../components/screen-top';
import { DaySymbol } from '../components/stitches';
import { ThreadDaySheet, type PickedDay } from '../components/thread-day-sheet';
import { ThreadMonth } from '../components/thread-month';
import { pocketLook } from '../constants/fabrics';
import { Motion } from '../constants/motion';
import { buttonShadow } from '../constants/raised';
import { CARD_PADDING } from '../constants/shape';
import { displayText } from '../constants/type';
import { markNoSpend, unmarkNoSpend } from '../hooks/no-spend-actions';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useCurrentDate } from '../hooks/use-current-date';
import { useResponsive } from '../hooks/use-responsive';
import { useSafeRouter } from '../hooks/use-safe-router';
import { useThread } from '../hooks/use-thread';
import { monthDay, weekdayName } from '../lib/day-names';
import { monthName, shiftMonth } from '../lib/display-date';
import { starText } from '../lib/overview';
import { shiftLimitDate } from '../lib/spending-limits';
import { dayState, monthThread, noSpendAction } from '../lib/thread';
import { feedback, withInteractionSound } from '../services/feedback';

const EARLIER = { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' } as const;
const LATER = { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' } as const;

export default function Thread() {
  const router = useSafeRouter(), ui = useUI(), today = useCurrentDate(), focused = useIsFocused();
  const { colors: C, dark, preferences } = useBulsaTheme();
  const { contentWidth, fontScale } = useResponsive();
  const { index: newest, error: readError, staleError, reload } = useThread();

  // A day saved on another screen gets its stitch here after coming back, not behind that screen.
  const [seen, setSeen] = useState({ index: newest, focused, wait: 0 }), index = seen.index;
  if (focused !== seen.focused || (focused && newest !== index)) setSeen({ index: focused ? newest : index, focused, wait: focused && !seen.focused ? Motion.sewWait : 0 });

  // null follows today, also into a new month.
  const [chosen, setChosen] = useState<string | null>(null), [picked, setPicked] = useState<string | null>(null), [offered, setOffered] = useState<string | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const current = today.slice(0, 7), month = chosen ?? current;
  const thread = useMemo(() => index && monthThread(index, month, today), [index, month, today]);
  const close = useCallback(() => { setPicked(null); setError(''); }, []);
  const pick = useCallback((date: string) => { setError(''); setPicked(before => before === date ? null : date); }, []);
  const day = useMemo<PickedDay | null>(() => picked && index ? { date: picked, state: dayState(index, picked, today), isToday: picked === today, noSpend: noSpendAction(index, picked, today) } : null, [index, picked, today]);

  if (!index || !thread) {
    return <BulsaScreen header={<ScreenTop title="Your thread" />}><ReadState loading={!readError} error={readError} retry={reload} /></BulsaScreen>;
  }
  const first = index.firstDay && index.firstDay.slice(0, 7) < current ? index.firstDay.slice(0, 7) : current;
  const look = pocketLook(preferences.pocketFabrics?.[preferences.themeStyle] ?? 'theme', preferences.themeStyle, dark);
  const loose = thread.days.filter(({ state }) => state === 'loose'), missed = loose.at(-1)?.date;
  // The day that was just recorded stays on its button, so nothing jumps under the thumb.
  if (missed && missed !== offered) setOffered(missed);
  const filled = !missed && offered?.startsWith(month) && index.sewnDays.has(offered) ? offered : null;
  const near = (date: string) => date > shiftLimitDate(today, -7) ? weekdayName(date) : monthDay(date);
  const star = starText(index, today);
  const forToday = month === current ? noSpendAction(index, today, today) : null;

  const turn = (by: number) => { const next = shiftMonth(month, by); close(); setChosen(next === current ? null : next); setOffered(null); };
  async function keep(date: string, action: 'mark' | 'unmark') {
    if (busy) return;
    setBusy(true); setError('');
    try { if (await (action === 'mark' ? markNoSpend : unmarkNoSpend)(date)) feedback('success'); }
    catch (cause) { feedback('error'); setError(cause instanceof Error ? cause.message : 'Could not save. Please try again.'); }
    finally { setBusy(false); }
  }
  const name = month.slice(0, 4) === today.slice(0, 4) ? monthName(month).split(' ')[0] : monthName(month);
  // Very large text stops growing where the name of the month would break in the middle.
  const largest = Math.max(1, (contentWidth - 116) / (Math.max(...name.split(' ').map(word => word.length)) * 12.5));
  const arrow = (label: string, icon: typeof EARLIER | typeof LATER, by: number, off: boolean) => <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }} disabled={off}
    onPress={withInteractionSound(() => turn(by), 'selection')} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, backgroundColor: C.button, boxShadow: buttonShadow(C), alignItems: 'center', justifyContent: 'center', opacity: off ? 0.35 : pressed ? 0.65 : 1 })}>
    <BulsaSymbol name={icon} size={24} tintColor={C.text} accessible={false} />
  </Pressable>;
  const count = (mark: 'sewn' | 'star' | 'loose', label: string, value: number) => <View>
    {mark !== 'sewn' && <View style={{ height: 1, marginLeft: 44, backgroundColor: C.track }} />}
    <View accessible accessibilityLabel={`${label}, ${value}`} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: look.face }}><DaySymbol mark={mark} colors={look} /></View>
      <Text style={[ui.body, { flex: 1 }]}>{label}</Text>
      <Text style={{ ...displayText(C, 16, 24), color: C.text, fontVariant: ['tabular-nums', 'lining-nums'], top: C.font === 'FamiljenGrotesk' ? -1 : 0 }}>{value}</Text>
    </View>
  </View>;

  return <View style={{ flex: 1, backgroundColor: C.background }}>
    {/* An open sheet is all there is for a screen reader, as with any other pop-up. */}
    <View style={{ flex: 1 }} accessibilityElementsHidden={!!day} importantForAccessibility={day ? 'no-hide-descendants' : 'auto'}>
      <BulsaScreen header={<ScreenTop title="Your thread" />} footer={(forToday || missed || filled) && <View style={{ gap: 10, paddingBottom: 8 }}>
        {!!error && !day && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
        {forToday && <DaysButton secondary selected={forToday === 'unmark'} sound="selection" title="Spent Nothing Today"
          accessibilityLabel={forToday === 'unmark' ? 'Spent nothing today. Take it back' : undefined} onPress={() => void keep(today, forToday)} />}
        {missed ? <DaysButton secondary sound="open" title={`Add What You Missed on ${near(missed)}`} onPress={() => pick(missed)} />
          : filled && <DaysButton secondary sound="open" title={`${near(filled)} Is Recorded`} onPress={() => pick(filled)} />}
      </View>}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text accessibilityRole="header" accessibilityLiveRegion="polite" maxFontSizeMultiplier={largest} style={[ui.heading, { flex: 1, minWidth: 0 }]}>{name}</Text>
          {arrow('Previous Month', EARLIER, -1, month <= first)}
          {arrow('Next Month', LATER, 1, month >= current)}
        </View>
        <RefreshError error={staleError} retry={reload} />
        <ThreadMonth month={month} days={thread.days} offset={thread.offset} today={today} picked={picked} look={look} width={contentWidth} fontScale={fontScale} wait={seen.wait} onPick={pick} />
        <View style={[ui.card, { paddingVertical: 6, paddingHorizontal: CARD_PADDING, gap: 0 }]}>
          {count('sewn', 'Days recorded', thread.sewn)}
          {count('star', 'Days within budget', thread.stars)}
          {count('loose', 'Days missed', loose.length)}
        </View>
        {month === current && !!star && <Text style={ui.body}>{star}</Text>}
        <Text style={ui.caption}>A star is a finished day within budget, or a day you spent nothing. One missed day in 7 is free, and you can still add it later.</Text>
      </BulsaScreen>
    </View>
    <ThreadDaySheet day={day} busy={busy} error={error} onClose={close} onNoSpend={(date, action) => void keep(date, action)}
      onAddExpense={date => { close(); router.push({ pathname: '/entry', params: { type: 'expense', date } }); }} />
  </View>;
}
