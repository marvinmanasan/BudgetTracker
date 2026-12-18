import { useEffect } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Motion } from '../constants/motion';
import { View } from 'react-native';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { formatCentavos } from '../lib/money';

// Savings goal bar used by the Overview card and the Savings screen.
// `progress` is 0–1 from savingsSummary; the spoken value keeps the real saved amount even above target.
export function SavingsProgress({ title, savedCentavos, targetCentavos, progress }: {
  title: string; savedCentavos: number; targetCentavos: number; progress: number;
}) {
  const { colors } = useBulsaTheme();
  const fill = useSharedValue(progress);
  useEffect(() => { fill.set(withTiming(progress, Motion.tabIndicator)); }, [fill, progress]);
  const animatedFill = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.get() }] }));
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={title}
    accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100), text: `${formatCentavos(savedCentavos)} saved of ${formatCentavos(targetCentavos)}` }}
    style={{ height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.track }}>
    <Animated.View accessible={false} style={[{ height: 8, backgroundColor: colors.accent, width: '100%', transformOrigin: 'left center' }, animatedFill]} />
  </View>;
}
