import { Tabs } from 'expo-router';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { Image, Keyboard, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Motion } from '@/constants/motion';
import { useBulsaTheme } from '@/hooks/use-bulsa-theme';
import { feedback } from '@/services/feedback';
import { liftSavedMessage } from '@/components/saved-toast';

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
  const selected = useSharedValue(focused ? 1 : 0);
  useEffect(() => { selected.set(withTiming(focused ? 1 : 0, Motion.tabIndicator)); }, [focused, selected]);
  const indicator = useAnimatedStyle(() => ({ opacity: selected.get(), transform: [{ scale: 0.9 + 0.1 * selected.get() }] }));
  return <Pressable accessibilityRole="tab" accessibilityLabel={title} accessibilityState={{ selected: focused }}
    onPress={onPress} onLongPress={onLongPress}
    style={({ pressed }) => [styles.tab, horizontal && styles.horizontal, pressed && styles.pressed]}>
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.indicator, { backgroundColor: highlight }, indicator]} />
    {icon}
    <Text style={[styles.label, bold && styles.labelOn, { color }]}>{title}</Text>
  </Pressable>;
}

function AdaptiveTabBar({ state, descriptors, emitter, navigateToTab, insets }: BarProps) {
  const { colors } = useBulsaTheme();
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
  return <View onLayout={({ nativeEvent }) => liftSavedMessage(nativeEvent.layout.height)}
    style={{ backgroundColor: colors.surface, borderTopWidth: 1, borderColor: colors.ring, paddingLeft: insets.left + 8, paddingRight: insets.right + 8, paddingTop: 5, paddingBottom: insets.bottom + 6 }}>
    <Text key={fontScale} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[styles.label, styles.labelOn, styles.measure]} onLayout={({ nativeEvent }) => {
        const measured = Math.ceil(nativeEvent.layout.width);
        setMeasurement(previous => previous.scale === fontScale && previous.width === measured ? previous : { scale: fontScale, width: measured });
      }}>Overview</Text>
    <View accessibilityRole="tablist" style={styles.grid}>
      {state.routes.map((route, index) => {
        const { title = route.name, tabBarIcon } = descriptors[route.key].options;
        const focused = index === state.index;
        const color = focused ? colors.onSummary : colors.muted;
        return <View key={route.key} style={{ width: columns === 4 ? '25%' : '50%', padding: 2 }}>
          <TabButton title={title} focused={focused} color={color} highlight={colors.summary} bold={focused}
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
  const { colors } = useBulsaTheme();
  return <Tabs tabBar={Platform.OS === 'web' ? undefined : props => <AdaptiveTabBar {...props} />}
    // Responsive tab switches: every tab is drawn once at start, behind the splash (lazy: false),
    // and a hidden tab never redraws (freezeOnBlur), so a tap only shows an already-drawn screen.
    screenOptions={{ headerShown: false, lazy: false, freezeOnBlur: true, sceneStyle: { backgroundColor: colors.background },
      tabBarActiveTintColor: colors.onSummary, tabBarInactiveTintColor: colors.muted,
      tabBarActiveBackgroundColor: colors.summary, tabBarStyle: { backgroundColor: colors.surface } }}>
    {destinations.map(({ name, title, icon, iconOn }) => <Tabs.Screen key={name} name={name} options={{ title,
      tabBarIcon: ({ focused, size }) => <View style={{ width: size, height: size }}>
        {/* Both drawings are ready, so the filled one shows in the same frame as the switch. */}
        <Image source={icon} fadeDuration={0} resizeMode="contain" style={{ width: size, height: size, tintColor: colors.muted, opacity: focused ? 0 : 1 }} accessible={false} />
        <Image source={iconOn} fadeDuration={0} resizeMode="contain" style={{ position: 'absolute', width: size, height: size, tintColor: colors.thread, opacity: focused ? 1 : 0 }} accessible={false} />
      </View>,
    }} />)}
  </Tabs>;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tab: { flexGrow: 1, minHeight: 52, minWidth: 48, paddingHorizontal: 4, paddingVertical: 6, gap: 2, alignItems: 'center', justifyContent: 'center', borderRadius: 16 },
  horizontal: { flexDirection: 'row', gap: 6 },
  indicator: { borderRadius: 16, boxShadow: 'inset 0px 1px 0px rgba(255,255,255,0.2), 0px 1px 3px rgba(0,0,0,0.25)' },
  pressed: { opacity: Motion.press.opacity, transform: [{ scale: Motion.press.scale }] },
  label: { fontSize: 12, lineHeight: 14, fontWeight: '600', flexShrink: 1, textAlign: 'center' },
  labelOn: { fontWeight: '700' },
  measure: { position: 'absolute', left: 0, top: 0, opacity: 0 },
});
