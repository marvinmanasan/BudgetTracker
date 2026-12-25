import { useIsFocused } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { BackButton, ReadState, RefreshError, useUI } from '../components/bulsa-form';
import { BulsaScreen } from '../components/bulsa-screen';
import { DaysButton } from '../components/days-button';
import { DaySymbol } from '../components/stitches';
import { ThreadDaySheet, type PickedDay } from '../components/thread-day-sheet';
import { ThreadMonth } from '../components/thread-month';
import { pocketLook } from '../constants/fabrics';
import { Motion } from '../constants/motion';
import { displayText } from '../constants/type';
import { noSpendResource } from '../hooks/daily-store';
import { ledgerResource } from '../hooks/ledger-store';
import { markNoSpend, unmarkNoSpend } from '../hooks/no-spend-actions';
import { useSharedResource } from '../hooks/shared-data';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useCurrentDate } from '../hooks/use-current-date';
import { useResponsive } from '../hooks/use-responsive';
import { useSafeRouter } from '../hooks/use-safe-router';
import { savingsResource } from '../hooks/use-savings';
import { useThreadIndex } from '../hooks/use-thread';
import { monthDay, weekdayName } from '../lib/day-names';
import { monthName, shiftMonth } from '../lib/display-date';
import { shiftLimitDate } from '../lib/spending-limits';
import { dayState, monthThread, noSpendAction } from '../lib/thread';
import { feedback, withInteractionSound } from '../services/feedback';

export default function Thread() {
  const router = useSafeRouter(), ui = useUI(), today = useCurrentDate(), focused = useIsFocused();
  const { colors: C, dark, preferences } = useBulsaTheme();
  const { contentWidth, fontScale } = useResponsive();
  const ledger = useSharedResource(ledgerResource), savings = useSharedResource(savingsResource), noSpend = useSharedResource(noSpendResource);
  const reads = [ledger, savings, noSpend];
  const retry = () => { for (const read of reads) void read.reload(); };

  // A day saved on another screen is sewn here after coming back, not behind that screen.
  const newest = useThreadIndex();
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
    const failed = reads.find(read => read.error)?.error ?? '';
    return <BulsaScreen header={<BackButton />}><ReadState loading={!failed} error={failed} retry={retry} /></BulsaScreen>;
  }
  const first = index.firstDay && index.firstDay.slice(0, 7) < current ? index.firstDay.slice(0, 7) : current;
  const look = pocketLook(preferences.pocketFabrics?.[preferences.themeStyle] ?? 'theme', preferences.themeStyle, dark);
  const loose = thread.days.filter(({ state }) => state === 'loose'), missed = loose.at(-1)?.date;
  // The day that was just sewn stays on its button, so nothing jumps under the thumb.
  if (missed && missed !== offered) setOffered(missed);
  const sewnNow = !missed && offered?.startsWith(month) && index.sewnDays.has(offered) ? offered : null;
  const near = (date: string) => date > shiftLimitDate(today, -7) ? weekdayName(date) : monthDay(date);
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
  const largest = Math.max(1, (contentWidth - 84) / (Math.max(...name.split(' ').map(word => word.length)) * 17.5));
  const arrow = (label: string, sign: string, by: number, off: boolean) => <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }} disabled={off}
    onPress={withInteractionSound(() => turn(by), 'selection')} style={({ pressed }) => ({ minWidth: 48, minHeight: 48, marginVertical: -2, alignItems: 'center', justifyContent: 'center', opacity: off ? 0.35 : pressed ? 0.65 : 1 })}>
    <Text style={[ui.backLabel, { fontSize: 24 }]}>{sign}</Text>
  </Pressable>;
  const count = (mark: 'sewn' | 'star' | 'loose', label: string, value: number) => <View>
    {mark !== 'sewn' && <View style={{ height: 1, marginLeft: 44, backgroundColor: C.track }} />}
    <View accessible accessibilityLabel={`${label}, ${value}`} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: look.face }}><DaySymbol mark={mark} colors={look} /></View>
      <Text style={[ui.body, { flex: 1 }]}>{label}</Text>
      <Text style={{ ...displayText(C, 16, 24), color: C.text, fontVariant: ['tabular-nums', 'lining-nums'], top: C.font === 'FamiljenGrotesk' ? -1 : 0 }}>{value}</Text>
    </View>
  </View>;

  return <View style={{ flex: 1, backgroundColor: C.background }}>
    {/* An open sheet is all there is for a screen reader, as with any other pop-up. */}
    <View style={{ flex: 1 }} accessibilityElementsHidden={!!day} importantForAccessibility={day ? 'no-hide-descendants' : 'auto'}>
      <BulsaScreen header={<BackButton />} footer={(forToday || missed || sewnNow) && <View style={{ gap: 12, paddingBottom: 8 }}>
        {!!error && !day && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
        {forToday && <DaysButton selected={forToday === 'unmark'} sound="selection" title={forToday === 'unmark' ? 'Today is sewn' : 'I spent ₱0 today'}
          accessibilityLabel={forToday === 'unmark' ? 'Today is sewn as a no-spend day. Take it back' : undefined} onPress={() => void keep(today, forToday)} />}
        {missed ? <DaysButton secondary sound="open" title={`Add what you missed on ${near(missed)}`} onPress={() => pick(missed)} />
          : sewnNow && <DaysButton secondary sound="open" title={`${near(sewnNow)} is sewn`} onPress={() => pick(sewnNow)} />}
      </View>}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: -12 }}>
          <Text accessibilityRole="header" accessibilityLiveRegion="polite" maxFontSizeMultiplier={largest} style={[ui.title, { flex: 1, minWidth: 0 }]}>{name}</Text>
          {arrow('Previous Month', '‹', -1, month <= first)}
          {arrow('Next Month', '›', 1, month >= current)}
        </View>
        <RefreshError error={reads.find(read => read.staleError)?.staleError ?? ''} retry={retry} />
        <ThreadMonth month={month} days={thread.days} offset={thread.offset} today={today} picked={picked} look={look} width={contentWidth} fontScale={fontScale} wait={seen.wait} onPick={pick} />
        <View style={[ui.card, { paddingVertical: 8, paddingHorizontal: 16, gap: 0 }]}>
          {count('sewn', 'Days sewn', thread.sewn)}
          {count('star', 'No-spend days', thread.noSpend)}
          {count('loose', 'Loose', loose.length)}
        </View>
        <Text style={ui.caption}>A missed day goes loose. The thread never restarts.</Text>
      </BulsaScreen>
    </View>
    <ThreadDaySheet day={day} busy={busy} error={error} onClose={close} onNoSpend={(date, action) => void keep(date, action)}
      onAddExpense={date => { close(); router.push({ pathname: '/entry', params: { type: 'expense', date } }); }} />
  </View>;
}
