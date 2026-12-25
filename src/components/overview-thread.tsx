import { memo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Motion } from '../constants/motion';
import { noSpendResource, showSaved } from '../hooks/daily-store';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useCurrentDate } from '../hooks/use-current-date';
import { useResponsive } from '../hooks/use-responsive';
import { useSafeRouter } from '../hooks/use-safe-router';
import { useThreadIndex } from '../hooks/use-thread';
import { monthName } from '../lib/display-date';
import { weekThread } from '../lib/overview';
import type { ThreadIndex } from '../lib/thread';
import { feedback, withInteractionSound } from '../services/feedback';
import { markNoSpendDay, unmarkNoSpendDay } from '../storage/no-spend';
import { useUI } from './bulsa-form';
import { cardLook, EndLink, SectionTop, usePocketLook } from './overview-parts';
import { FabricPanel } from './pocket';
import { WeekThread } from './stitches';

// A day marked as ₱0 is green, as its star is.
const MARKED = { light: { fill: '#DAEDDD', ring: '#2C6A46', ink: '#1F5535' }, dark: { fill: '#1E3B29', ring: '#93D3A6', ink: '#93D3A6' } };
const ROW_HEIGHT = 88;

/** The last seven days as one sewn line, with the ₱0 button for today. */
export const OverviewThread = memo(function OverviewThread() {
  const index = useThreadIndex();
  return index && <ThreadCard index={index} />;
});

function ThreadCard({ index }: { index: ThreadIndex }) {
  const router = useSafeRouter(), today = useCurrentDate(), look = usePocketLook(), ui = useUI();
  const { colors: C, dark } = useBulsaTheme();
  const { contentWidth: width } = useResponsive();
  const [height, setHeight] = useState(ROW_HEIGHT);
  const [error, setError] = useState('');
  const saving = useRef(false);
  const week = weekThread(index, today), marked = week.noSpend === 'unmark', logged = !week.noSpend;
  const open = withInteractionSound(() => router.push('/thread' as Parameters<typeof router.push>[0]), 'open');
  async function markToday() {
    if (saving.current) return;
    saving.current = true;
    setError('');
    try { showSaved(noSpendResource, await (marked ? unmarkNoSpendDay : markNoSpendDay)(today)); feedback(marked ? 'selection' : 'success'); }
    catch (cause) { feedback('error'); setError(cause instanceof Error ? cause.message : 'Could not save this day. Try again.'); }
    finally { saving.current = false; }
  }
  const tone = marked ? MARKED[dark ? 'dark' : 'light'] : { fill: C.button, ring: C.ring, ink: logged ? C.muted : C.accent };
  return <View style={styles.section}>
    <SectionTop title="Your thread"><EndLink title={monthName(today.slice(0, 7)).split(' ')[0]} accessibilityLabel="Open your thread" onPress={open} /></SectionTop>
    <View style={[cardLook(C), styles.card]}>
      <Pressable accessibilityRole="button" accessibilityLabel={week.spoken} accessibilityHint="Opens the whole month." onPress={open}
        onLayout={event => setHeight(Math.max(ROW_HEIGHT, Math.ceil(event.nativeEvent.layout.height)))} style={({ pressed }) => [styles.week, pressed && styles.pressed]}>
        <FabricPanel width={width} height={height} look={look} />
        <WeekThread days={week.days} look={look} width={width} accessibilityLabel={week.spoken} />
      </Pressable>
      <View style={styles.bottom}>
        <View style={styles.words}>
          <Text style={[styles.count, { color: C.text }]}>{week.countText}</Text>
          <Text style={[styles.today, { color: C.muted }]}>{week.todayText}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={logged ? 'Today has an expense' : 'No-spend day'} accessibilityState={{ selected: marked, disabled: logged }}
          accessibilityHint={logged ? undefined : marked ? 'Takes it back.' : 'Marks today as spent ₱0.'} disabled={logged} hitSlop={2} onPress={() => void markToday()}
          style={({ pressed }) => [styles.button, { backgroundColor: tone.fill, boxShadow: `0px 0px 0px 1px ${tone.ring}` }, pressed && Motion.pressWide.look]}>
          <Text style={[styles.buttonText, { color: tone.ink }]}>{marked ? '₱0 today' : logged ? 'Logged' : 'No-spend day'}</Text>
        </Pressable>
      </View>
      {!!error && <Text accessibilityLiveRegion="polite" style={[ui.error, styles.error]}>{error}</Text>}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: 16, marginTop: 8 },
  card: { overflow: 'hidden' },
  week: { minHeight: ROW_HEIGHT },
  pressed: { opacity: 0.85 },
  bottom: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: 16 },
  words: { flexShrink: 1 },
  count: { fontSize: 16, lineHeight: 24, fontWeight: '600', fontVariant: ['tabular-nums'] },
  today: { fontSize: 14, lineHeight: 20 },
  button: { minWidth: 140, minHeight: 44, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 16, lineHeight: 24, fontWeight: '600', textAlign: 'center' },
  error: { paddingHorizontal: 16, paddingBottom: 16 },
});
