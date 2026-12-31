import { Tabs } from 'expo-router';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useReadable, useWindow } from '../hooks/use-fit';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Motion } from '@/constants/motion';
import { floatShadow } from '@/constants/raised';
import { useBulsaLook } from '@/hooks/use-bulsa-theme';
import { setTabBarTop, useKeyboardOpen } from '@/hooks/use-tab-bar-space';
import { columnWidth, MAX_CONTENT_WIDTH } from '@/lib/responsive';
import { feedback } from '@/services/feedback';

type BarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const destinations = [
  { name: 'index', title: 'Overview', icon: require('../../assets/icons/overview.png'), iconOn: require('../../assets/icons/overview-on.png') },
  { name: 'wallets', title: 'Wallets', icon: require('../../assets/icons/wallets.png'), iconOn: require('../../assets/icons/wallets-on.png') },
  { name: 'budgets', title: 'Budgets', icon: require('../../assets/icons/budgets.png'), iconOn: require('../../assets/icons/budgets-on.png') },
  { name: 'activity', title: 'Activity', icon: require('../../assets/icons/activity.png'), iconOn: require('../../assets/icons/activity-on.png') },
] as const;

type TabButtonProps = {
  title: string; focused: boolean; color: string; highlight: string; horizontal: boolean;
  icon: ReactNode; bold: boolean; onPress: () => void; onLongPress: () => void;
};

// One tab. The press look shows on touch-down; the selected highlight fades and grows in on the
// UI thread, so the tab content switches at once and the animation never delays it.
function TabButton({ title, focused, color, highlight, horizontal, icon, bold, onPress, onLongPress }: TabButtonProps) {
  const selected = useSharedValue(focused ? 1 : 0), readable = useReadable();
  useEffect(() => { selected.set(withTiming(focused ? 1 : 0, Motion.tabIndicator)); }, [focused, selected]);
  const indicator = useAnimatedStyle(() => ({ opacity: selected.get(), transform: [{ scale: 0.9 + 0.1 * selected.get() }] }));
  return <Pressable accessibilityRole="tab" accessibilityLabel={title} accessibilityState={{ selected: focused }}
    onPress={onPress} onLongPress={onLongPress}
    style={({ pressed }) => [styles.tab, horizontal && styles.horizontal, pressed && styles.pressed]}>
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.indicator, horizontal && styles.indicatorLow, { backgroundColor: highlight }, indicator]} />
    {icon}
    <Text style={[styles.label, bold && styles.labelOn, readable(12), { color }]}>{title}</Text>
  </Pressable>;
}

// Room beside the bar, inside its edge and between its tabs, and how far the page fades above it.
const SIDE = 16, PAD = 5, GAP = 2, FADE = 12; // as high as the air under a message (use-tab-bar-space), so it never darkens one

// The bar floats: the page runs on under it (see use-tab-bar-space for the room each page keeps).
function AdaptiveTabBar({ state, descriptors, emitter, navigateToTab, insets }: BarProps) {
  const { colors } = useBulsaLook();
  const { width, fontScale } = useWindow(), readable = useReadable();
  const [measurement, setMeasurement] = useState({ scale: 0, width: 0 });
  if (useKeyboardOpen()) return null;

  const inner = Math.min(MAX_CONTENT_WIDTH, width - insets.left - insets.right - 2 * SIDE) - 2 * PAD;
  // Overview is the widest of the four fixed labels. Measure it at the device's actual text scale.
  const labelWidth = measurement.scale === fontScale ? measurement.width : 58 * fontScale;
  const columns = (inner - 3 * GAP) / 4 >= Math.max(48, labelWidth + 8) ? 4 : 2;
  // The three buttons of a phone already lift the bar, so it needs less air above them.
  const under = insets.bottom + (insets.bottom > 30 ? 10 : 18);
  return <View pointerEvents="box-none" style={styles.place}>
    {/* The page fades out here, so text that scrolls under the bar never mixes with the labels. */}
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundImage: `linear-gradient(to bottom, ${colors.background}00, ${colors.background} 15px)` }]} />
    {/* Everything from the bar down takes touches: rows that cannot be seen there must not open. */}
    <View onLayout={({ nativeEvent }) => setTabBarTop(nativeEvent.layout.height)}
      style={{ paddingLeft: insets.left + SIDE, paddingRight: insets.right + SIDE, paddingBottom: under }}>
      <Text key={fontScale} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={[styles.label, styles.labelOn, readable(12), styles.measure]} onLayout={({ nativeEvent }) => {
          const measured = Math.ceil(nativeEvent.layout.width);
          setMeasurement(previous => previous.scale === fontScale && previous.width === measured ? previous : { scale: fontScale, width: measured });
        }}>Overview</Text>
      {/* 94% solid. */}
      <View accessibilityRole="tablist" style={[styles.bar, { borderRadius: columns === 4 ? 33 : 24, backgroundColor: `${colors.surface}F0`, boxShadow: floatShadow(colors) }]}>
        {state.routes.map((route, index) => {
          const { title = route.name, tabBarIcon } = descriptors[route.key].options;
          const focused = index === state.index;
          const color = focused ? colors.text : colors.muted;
          return <View key={route.key} style={{ width: columnWidth(inner, GAP, columns) }}>
            <TabButton title={title} focused={focused} color={color} highlight={colors.selected} bold={focused}
              horizontal={columns === 2} icon={tabBarIcon?.({ focused, color, size: 24 })}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) { feedback('selection', 'tab'); navigateToTab(route.key); }
              }}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })} />
          </View>;
        })}
      </View>
    </View>
  </View>;
}

export default function BulsaTabs() {
  const { colors } = useBulsaLook();
  return <Tabs tabBar={Platform.OS === 'web' ? undefined : props => <AdaptiveTabBar {...props} />}
    // Responsive tab switches: every tab is drawn once at start, behind the splash (lazy: false),
    // and a hidden tab never redraws (freezeOnBlur), so a tap only shows an already-drawn screen.
    screenOptions={{ headerShown: false, lazy: false, freezeOnBlur: true, sceneStyle: { backgroundColor: colors.background },
      tabBarActiveTintColor: colors.text, tabBarInactiveTintColor: colors.muted,
      tabBarActiveBackgroundColor: colors.selected, tabBarStyle: { backgroundColor: colors.surface } }}>
    {destinations.map(({ name, title, icon, iconOn }) => <Tabs.Screen key={name} name={name} options={{ title,
      tabBarIcon: ({ focused, size }) => <View style={{ width: size, height: size }}>
        {/* Both drawings are ready, so the filled one shows in the same frame as the switch. */}
        <Image source={icon} fadeDuration={0} resizeMode="contain" style={{ width: size, height: size, tintColor: colors.muted, opacity: focused ? 0 : 1 }} accessible={false} />
        <Image source={iconOn} fadeDuration={0} resizeMode="contain" style={{ position: 'absolute', width: size, height: size, tintColor: colors.accent, opacity: focused ? 1 : 0 }} accessible={false} />
      </View>,
    }} />)}
  </Tabs>;
}

const styles = StyleSheet.create({
  place: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: FADE },
  bar: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: GAP, padding: PAD },
  tab: { minHeight: 56, paddingHorizontal: 2, paddingVertical: 6, gap: 2, alignItems: 'center', justifyContent: 'center' },
  // Two rows: icon beside label.
  horizontal: { flexDirection: 'row', minHeight: 48, gap: 4 },
  indicator: { borderRadius: 28 },
  indicatorLow: { borderRadius: 19 },
  pressed: { opacity: Motion.press.opacity, transform: [{ scale: Motion.press.scale }] },
  label: { fontSize: 12, lineHeight: 16, fontWeight: '600', flexShrink: 1, textAlign: 'center' },
  labelOn: { fontWeight: '700' },
  measure: { position: 'absolute', left: 0, top: 0, opacity: 0 },
});
