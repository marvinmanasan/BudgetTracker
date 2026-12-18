import { Tabs } from 'expo-router';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { Image, Keyboard, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Motion } from '@/constants/motion';
import { useBulsaTheme } from '@/hooks/use-bulsa-theme';
import { feedback } from '@/services/feedback';

type BarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const destinations = [
  { name: 'index', title: 'Overview', icon: require('../../assets/icons/overview.png') },
  { name: 'wallets', title: 'Wallets', icon: require('../../assets/icons/wallets.png') },
  { name: 'budgets', title: 'Budgets', icon: require('../../assets/icons/budgets.png') },
  { name: 'activity', title: 'Activity', icon: require('../../assets/icons/activity.png') },
] as const;

type TabButtonProps = {
  title: string; focused: boolean; color: string; highlight: string; horizontal: boolean;
  icon: ReactNode; onPress: () => void; onLongPress: () => void;
};

// One tab. The press look shows on touch-down; the selected highlight fades and grows in on the
// UI thread, so the tab content switches at once and the animation never delays it.
function TabButton({ title, focused, color, highlight, horizontal, icon, onPress, onLongPress }: TabButtonProps) {
  const selected = useSharedValue(focused ? 1 : 0);
  useEffect(() => { selected.set(withTiming(focused ? 1 : 0, Motion.tabIndicator)); }, [focused, selected]);
  const indicator = useAnimatedStyle(() => ({ opacity: selected.get(), transform: [{ scale: 0.9 + 0.1 * selected.get() }] }));
  return <Pressable accessibilityRole="tab" accessibilityLabel={title} accessibilityState={{ selected: focused }}
    onPress={onPress} onLongPress={onLongPress}
    style={({ pressed }) => [styles.tab, horizontal && styles.horizontal, pressed && styles.pressed]}>
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.indicator, { backgroundColor: highlight }, indicator]} />
    {icon}
    <Text style={[styles.label, { color }]}>{title}</Text>
  </Pressable>;
}

function AdaptiveTabBar({ state, descriptors, emitter, navigateToTab, insets }: BarProps) {
  const { colors, dark } = useBulsaTheme();
  const { width, fontScale } = useWindowDimensions();
  const [measurement, setMeasurement] = useState({ scale: 0, width: 0 });
  const [keyboardVisible, setKeyboardVisible] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  if (keyboardVisible) return null;

  const available = width - insets.left - insets.right - 16;
  // Overview is the widest of the four fixed labels. Measure it at the device's actual text scale.
  const labelWidth = measurement.scale === fontScale ? measurement.width : 58 * fontScale;
  const columns = available / 4 >= Math.max(48, labelWidth + 12) ? 4 : 2;
  return <View style={{ backgroundColor: colors.surface, paddingLeft: insets.left + 8, paddingRight: insets.right + 8, paddingTop: 6, paddingBottom: insets.bottom + 6 }}>
    <Text key={fontScale} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[styles.label, styles.measure]} onLayout={({ nativeEvent }) => {
        const measured = Math.ceil(nativeEvent.layout.width);
        setMeasurement(previous => previous.scale === fontScale && previous.width === measured ? previous : { scale: fontScale, width: measured });
      }}>Overview</Text>
    <View accessibilityRole="tablist" style={styles.grid}>
      {state.routes.map((route, index) => {
        const { title = route.name, tabBarIcon } = descriptors[route.key].options;
        const focused = index === state.index;
        const color = focused ? (dark ? colors.onAccent : colors.text) : colors.muted;
        return <View key={route.key} style={{ width: columns === 4 ? '25%' : '50%', padding: 2 }}>
          <TabButton title={title} focused={focused} color={color} highlight={dark ? colors.accent : colors.selected}
            horizontal={columns === 2} icon={tabBarIcon?.({ focused, color, size: 24 })}
            onPress={() => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) { feedback('selection', 'tab'); navigateToTab(route.key); }
            }}
            onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })} />
        </View>;
      })}
    </View>
  </View>;
}

export default function BulsaTabs() {
  const { colors, dark } = useBulsaTheme();
  return <Tabs tabBar={Platform.OS === 'web' ? undefined : props => <AdaptiveTabBar {...props} />}
    // Responsive tab switches: every tab is drawn once at start, behind the splash (lazy: false),
    // and a hidden tab never redraws (freezeOnBlur), so a tap only shows an already-drawn screen.
    screenOptions={{ headerShown: false, lazy: false, freezeOnBlur: true, sceneStyle: { backgroundColor: colors.background },
      tabBarActiveTintColor: dark ? colors.onAccent : colors.text, tabBarInactiveTintColor: colors.muted,
      tabBarActiveBackgroundColor: dark ? colors.accent : colors.selected, tabBarStyle: { backgroundColor: colors.surface } }}>
    {destinations.map(({ name, title, icon }) => <Tabs.Screen key={name} name={name} options={{ title,
      tabBarIcon: ({ focused, size }) => <Image source={icon} resizeMode="contain" style={{ width: size, height: size, tintColor: focused ? (dark ? colors.onAccent : colors.text) : colors.muted }} accessible={false} />,
    }} />)}
  </Tabs>;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tab: { flexGrow: 1, minHeight: 48, minWidth: 48, paddingHorizontal: 4, paddingVertical: 6, gap: 3, alignItems: 'center', justifyContent: 'center', borderRadius: 16 },
  horizontal: { flexDirection: 'row', gap: 6 },
  indicator: { borderRadius: 16 },
  pressed: { opacity: Motion.press.opacity, transform: [{ scale: Motion.press.scale }] },
  label: { fontSize: 12, fontWeight: '600', flexShrink: 1, textAlign: 'center' },
  measure: { position: 'absolute', left: 0, top: 0, opacity: 0 },
});
