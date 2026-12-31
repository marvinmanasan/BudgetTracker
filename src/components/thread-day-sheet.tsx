import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Pressable, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Motion } from '../constants/motion';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { longDay } from '../lib/day-names';
import type { DayState } from '../lib/thread';
import { withInteractionSound } from '../services/feedback';
import { useUI } from './bulsa-form';
import { BulsaSymbol } from './bulsa-symbol';
import { Icons } from './bulsa-ui';
import { DaysButton } from './days-button';
import { floatShadow } from '../constants/raised';
import { SHAPE } from '../constants/shape';

const LINES: Record<DayState, string> = {
  sewn: 'This day is recorded.', star: 'This day is within budget.',
  loose: 'Nothing is recorded on this day.', open: 'Nothing is recorded today yet.', blank: '',
};
export type PickedDay = { date: string; state: DayState; isToday: boolean; /** What "Spent nothing" does, or null when the day has an expense. */ noSpend: 'mark' | 'unmark' | null };

/** The choices for one day. It lies on the screen instead of in a window of its own, so it opens at once. */
export function ThreadDaySheet({ day, busy, error, onClose, onAddExpense, onNoSpend }: {
  day: PickedDay | null; busy: boolean; error: string; onClose: () => void; onAddExpense: (date: string) => void; onNoSpend: (date: string, action: 'mark' | 'unmark') => void;
}) {
  const ui = useUI(), { colors: C } = useBulsaLook(), { screenPadding } = useResponsive(), insets = useSafeAreaInsets();
  // The last day stays while the sheet slides away.
  const [last, setLast] = useState(day);
  if (day && day !== last) setLast(day);
  const shown = day ?? last, open = !!day;
  const [height, setHeight] = useState(400);
  const down = useSharedValue(1);
  useEffect(() => { down.set(withTiming(open ? 0 : 1, Motion.tuck)); }, [down, open]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: down.get() * height * 1.1 }] }));
  useFocusEffect(useCallback(() => {
    if (!open) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => back.remove();
  }, [onClose, open]));
  if (!shown) return null;
  return <Animated.View pointerEvents={open ? 'auto' : 'none'} accessibilityViewIsModal={open} accessibilityElementsHidden={!open} importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
    onLayout={event => setHeight(Math.ceil(event.nativeEvent.layout.height))}
    style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: SHAPE.sheet, borderTopRightRadius: SHAPE.sheet, backgroundColor: C.surface, boxShadow: floatShadow(C) }, slide]}>
    <View style={{ width: '100%', maxWidth: 600, alignSelf: 'center', paddingTop: 20, paddingHorizontal: screenPadding, paddingBottom: 28 + insets.bottom, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Text accessibilityRole="header" style={ui.heading}>{shown.isToday ? 'Today' : longDay(shown.date)}</Text>
          <Text accessibilityLiveRegion="polite" style={error ? ui.error : ui.caption}>{error || (shown.noSpend === 'unmark' ? 'Nothing was spent on this day.' : LINES[shown.state])}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={withInteractionSound(onClose, 'close')}
          style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.65 : 1 })}>
          <BulsaSymbol name={Icons.close} size={24} tintColor={C.text} accessible={false} />
        </Pressable>
      </View>
      <DaysButton title="Add Expense" icon={Icons.expense} disabled={busy} onPress={() => onAddExpense(shown.date)} />
      {shown.noSpend && <DaysButton secondary selected={shown.noSpend === 'unmark'} sound="selection" title={shown.isToday ? 'Spent Nothing Today' : 'Spent Nothing That Day'}
        accessibilityLabel={shown.noSpend === 'unmark' ? 'Spent nothing. Take it back' : undefined}
        onPress={() => onNoSpend(shown.date, shown.noSpend!)} />}
    </View>
  </Animated.View>;
}
