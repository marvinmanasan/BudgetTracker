import { memo, useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, G, Image, Path, Rect } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { THEME_COLORS } from '../constants/bulsa';
import { pocketLook } from '../constants/fabrics';
import { Motion } from '../constants/motion';
import { buttonShadow } from '../constants/raised';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { useSafeRouter } from '../hooks/use-safe-router';
import type { ThemeStyle } from '../lib/preferences';
import { feedback, withInteractionSound } from '../services/feedback';
import { BulsaSymbol } from './bulsa-symbol';
import { useUI } from './bulsa-form';
import { Icons } from './bulsa-ui';
import { SelectionFade } from './motion-views';
import { cardLook, EndLink, Press } from './overview-parts';

const POCKET = 'M22 34 Q72.5 42 123 34 Q126 34 126 37 V59 Q126 72 113 72 H32 Q19 72 19 59 V37 Q19 34 22 34 Z';
const LOOKS = [
  { style: 'stitched', label: 'Stitched leather', grain: require('../../assets/images/grain-leather.png'), stitch: 'M24 42 V59 Q24 67 32 67 H113 Q121 67 121 59 V42 Q72.5 49 24 42 Z', dash: '5 4', thread: 1.6 },
  { style: 'denim', label: 'Denim pocket', grain: require('../../assets/images/grain-denim.png'), stitch: 'M23.5 41.5 V59 Q23.5 67.5 32 67.5 H113 Q121.5 67.5 121.5 59 V41.5 Q72.5 48 23.5 41.5 Z', dash: '4 3', thread: 1.2 },
] as const satisfies readonly { style: ThemeStyle; [part: string]: unknown }[];

/** Shown once to people who update: the new look, their choice of it, and the way to the list of new things. */
export const UpdateCard = memo(function UpdateCard() {
  const { preferences: { whatsNewSeen } } = useBulsaTheme();
  const [gone, setGone] = useState(!!whatsNewSeen);
  const hide = useCallback(() => setGone(true), []);
  return gone ? null : <NewsCard onGone={hide} />;
});

function NewsCard({ onGone }: { onGone: () => void }) {
  const router = useSafeRouter(), ui = useUI();
  const { colors: C, dark, preferences, error, save } = useBulsaTheme();
  const { contentWidth, fontScale } = useResponsive();
  const still = useReducedMotion();
  const [closed, setClosed] = useState(false), away = closed || !!preferences.whatsNewSeen;
  const opacity = useSharedValue(1);
  // It fades first, and only then the parts under it move up.
  useEffect(() => {
    if (!away) { opacity.set(1); return; }
    if (still) { if (preferences.whatsNewSeen) onGone(); return; }
    opacity.set(withTiming(0, Motion.fade, finished => { 'worklet'; if (finished && preferences.whatsNewSeen) scheduleOnRN(onGone); }));
  }, [away, preferences.whatsNewSeen, still, onGone, opacity]);
  const look = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  // Not saved: it comes back and says why.
  const seen = () => { setClosed(true); void save({ whatsNewSeen: true }).then(saved => { if (!saved) setClosed(false); }); };
  // The longest label is about 100 wide at normal text size, beside the check.
  const sideBySide = (contentWidth - 32 - 8) / 2 - 16 - 24 >= 104 * fontScale;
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
    <View accessibilityRole="radiogroup" accessibilityLabel="Theme" style={[styles.looks, !sideBySide && styles.column]}>
      {LOOKS.map(({ style, label, grain, stitch, dash, thread }) => {
        const selected = preferences.themeStyle === style, P = THEME_COLORS[style][dark ? 'dark' : 'light'];
        return <Press key={style} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: selected }}
          onPress={() => { if (selected) return; feedback('selection'); void save({ themeStyle: style }); }}
          style={[styles.look, sideBySide && styles.grow, { backgroundColor: C.surface, boxShadow: selected ? undefined : `inset ${buttonShadow(C)}` }]}>
          <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.preview}>
            <Svg width="100%" height="100%" viewBox="4.5 22 136 56">
              <Defs><ClipPath id={`news-${style}`}><Path d={POCKET} /></ClipPath></Defs>
              <Rect x={4.5} y={22} width={136} height={56} fill={P.background} />
              <Rect x={46} y={28} width={52} height={20} rx={2} fill="#C3A5DB" />
              <Path d={POCKET} fill={P.summary} />
              <G clipPath={`url(#news-${style})`} opacity={pocketLook('theme', style, dark).imageOpacity}>
                <Image href={grain} width={100} height={100} />
                <Image href={grain} x={100} width={100} height={100} />
              </G>
              <Path d={stitch} fill="none" stroke={P.thread} strokeWidth={thread} strokeDasharray={dash} strokeLinecap="round" />
            </Svg>
          </View>
          <View style={styles.name}>
            <Text style={[styles.label, { color: C.text }]}>{label}</Text>
            <SelectionFade visible={selected}>
              <Svg width={20} height={20} viewBox="0 0 24 24">
                <Circle cx={12} cy={12} r={10} fill={C.accent} />
                <Path d="M7 12.5 L10.5 16 L17 9" fill="none" stroke={C.surface} strokeWidth={2} />
              </Svg>
            </SelectionFade>
          </View>
          <SelectionFade visible={selected} style={[styles.outline, { boxShadow: `inset 0px 0px 0px 2px ${C.accent}` }]} />
        </Press>;
      })}
    </View>
    {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
    <View style={styles.link}><EndLink title="See what’s new" onPress={() => { router.push('/whats-new'); seen(); }} /></View>
  </Animated.View>;
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 16 },
  heading: { gap: 4 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  grow: { flex: 1, minWidth: 0 },
  close: { width: 48, height: 48, marginVertical: -12, marginRight: -18, alignItems: 'center', justifyContent: 'center' },
  small: { fontSize: 14, lineHeight: 20 },
  looks: { flexDirection: 'row', gap: 8 },
  column: { flexDirection: 'column' },
  look: { padding: 8, gap: 8, borderRadius: 16 },
  preview: { width: '100%', aspectRatio: 136 / 56, borderRadius: 10, overflow: 'hidden' },
  name: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 20 },
  label: { flex: 1, minWidth: 0, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  outline: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: 16 },
  // The link's own room for the finger.
  link: { alignSelf: 'flex-start', marginLeft: -8 },
});
