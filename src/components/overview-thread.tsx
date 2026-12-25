import { memo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useMoneyHidden } from '../hooks/money-privacy';
import { markNoSpend, unmarkNoSpend } from '../hooks/no-spend-actions';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useCurrentDate } from '../hooks/use-current-date';
import { usePocketLook } from '../hooks/use-pocket-look';
import { useResponsive } from '../hooks/use-responsive';
import { useSafeRouter } from '../hooks/use-safe-router';
import { useThreadIndex } from '../hooks/use-thread';
import { monthName } from '../lib/display-date';
import { weekThread } from '../lib/overview';
import type { ThreadIndex } from '../lib/thread';
import { feedback, withInteractionSound } from '../services/feedback';
import { useUI } from './bulsa-form';
import { cardLook, EndLink, SectionTop } from './overview-parts';
import { FabricPanel } from './pocket';
import { WeekThread } from './stitches';

const ROW_HEIGHT = 88;

/** The last seven days as one sewn line. While today has no expense, one tap marks it as nothing spent. */
export const OverviewThread = memo(function OverviewThread() {
  const index = useThreadIndex();
  return index && <ThreadCard index={index} />;
});

function ThreadCard({ index }: { index: ThreadIndex }) {
  const router = useSafeRouter(), today = useCurrentDate(), look = usePocketLook(), ui = useUI();
  const { colors: C } = useBulsaLook(), hidden = useMoneyHidden();
  const { contentWidth: width } = useResponsive();
  const [height, setHeight] = useState(ROW_HEIGHT);
  const [error, setError] = useState('');
  const week = weekThread(index, today, hidden), marked = week.noSpend === 'unmark';
  const open = withInteractionSound(() => router.push('/thread' as Parameters<typeof router.push>[0]), 'open');
  async function markToday() {
    setError('');
    try { if (await (marked ? unmarkNoSpend : markNoSpend)(today)) feedback(marked ? 'selection' : 'success'); }
    catch (cause) { feedback('error'); setError(cause instanceof Error ? cause.message : 'Could not save this day. Try again.'); }
  }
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
        {week.noSpend && <Pressable accessibilityRole="button" accessibilityLabel={marked ? 'Spent nothing today. Undo' : 'Spent nothing today'} onPress={() => void markToday()}
          style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
          <Text style={[styles.linkText, { color: C.accent }]}>{marked ? 'Undo' : 'Spent nothing today'}</Text>
        </Pressable>}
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
  words: { flexGrow: 1, flexShrink: 1 },
  count: { fontSize: 16, lineHeight: 24, fontWeight: '600', fontVariant: ['tabular-nums'] },
  today: { fontSize: 14, lineHeight: 20 },
  link: { minWidth: 48, minHeight: 48, marginVertical: -2, justifyContent: 'center', alignItems: 'flex-end' },
  linkText: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  error: { paddingHorizontal: 16, paddingBottom: 16 },
});
