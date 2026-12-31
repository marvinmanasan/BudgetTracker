import { memo, useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Motion } from '../constants/motion';
import { CARD_PADDING } from '../constants/shape';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useSafeRouter } from '../hooks/use-safe-router';
import { withInteractionSound } from '../services/feedback';
import { BulsaSymbol } from './bulsa-symbol';
import { useUI } from './bulsa-form';
import { Icons } from './bulsa-ui';
import { cardLook, EndLink } from './overview-parts';
import { ThemePicker } from './theme-picker';

/** Shown once to people who update: the new look, their choice of it, and the way to the list of new things. */
export const UpdateCard = memo(function UpdateCard() {
  const { preferences: { newLookSeen } } = useBulsaTheme();
  const [gone, setGone] = useState(!!newLookSeen);
  const hide = useCallback(() => setGone(true), []);
  return gone ? null : <NewsCard onGone={hide} />;
});

function NewsCard({ onGone }: { onGone: () => void }) {
  const router = useSafeRouter(), ui = useUI();
  const { colors: C, dark, preferences, error, save } = useBulsaTheme();
  const still = useReducedMotion();
  const [closed, setClosed] = useState(false), away = closed || !!preferences.newLookSeen;
  const opacity = useSharedValue(1);
  // It fades first, and only then the parts under it move up.
  useEffect(() => {
    if (!away) { opacity.set(1); return; }
    if (still) { if (preferences.newLookSeen) onGone(); return; }
    opacity.set(withTiming(0, Motion.fade, finished => { 'worklet'; if (finished && preferences.newLookSeen) scheduleOnRN(onGone); }));
  }, [away, preferences.newLookSeen, still, onGone, opacity]);
  const look = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  // Not saved: it comes back and says why.
  const seen = () => { setClosed(true); void save({ newLookSeen: true }).then(saved => { if (!saved) setClosed(false); }); };
  return <Animated.View pointerEvents={away ? 'none' : 'auto'} style={[cardLook(C), styles.card, look]}>
    <View style={styles.heading}>
      <View style={styles.top}>
        <Text accessibilityRole="header" style={[ui.heading, styles.grow]}>Bulsa has a new look</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={withInteractionSound(seen, 'close')} style={({ pressed }) => [styles.close, pressed && { opacity: 0.6 }]}>
          <BulsaSymbol name={Icons.close} size={20} tintColor={C.muted} accessible={false} />
        </Pressable>
      </View>
      <Text style={[styles.small, { color: C.muted }]}>Pick your theme. It’s also in Settings.</Text>
    </View>
    <ThemePicker value={preferences.themeStyle} dark={dark} onChange={style => { if (style !== preferences.themeStyle) void save({ themeStyle: style }); }} />
    {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
    <View style={styles.link}><EndLink title="See what’s new" onPress={() => { router.push('/whats-new'); seen(); }} /></View>
  </Animated.View>;
}

const styles = StyleSheet.create({
  card: { padding: CARD_PADDING, gap: 16 },
  heading: { gap: 4 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  grow: { flex: 1, minWidth: 0 },
  close: { width: 48, height: 48, marginVertical: -12, marginRight: -18, alignItems: 'center', justifyContent: 'center' },
  small: { fontSize: 14, lineHeight: 20 },
  // The link's own room for the finger.
  link: { alignSelf: 'flex-start', marginLeft: -8 },
});
