import { useEffect, type PropsWithChildren } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Motion } from '../constants/motion';

// Small moving parts shared by the UI kit. Each one starts at its value (nothing plays when a screen
// opens) and moves only when the value changes. Reanimated skips the movement with Reduce Motion on.

/** Fill of a rounded track, 0–1. It slides instead of stretching, so its end stays round. The track must hide overflow. */
export function ProgressFill({ ratio, color, height }: { ratio: number; color: string; height: number }) {
  const value = useSharedValue(ratio);
  useEffect(() => { value.set(withTiming(ratio, Motion.value)); }, [ratio, value]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: `${(value.get() - 1) * 100}%` }] }));
  return <Animated.View accessible={false} style={[{ height, width: '100%', borderRadius: height / 2, backgroundColor: color }, slide]} />;
}

/** A mark of the selected choice. It fades in when chosen and out when another is. */
export function SelectionFade({ visible, style, children }: PropsWithChildren<{ visible: boolean; style?: StyleProp<ViewStyle> }>) {
  const opacity = useSharedValue(visible ? 1 : 0);
  useEffect(() => { opacity.set(withTiming(visible ? 1 : 0, Motion.selection)); }, [opacity, visible]);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return <Animated.View pointerEvents="none" accessible={false} style={[style, fade]}>{children}</Animated.View>;
}

/** The highlight behind the active segment. It slides from the old choice to the new one. */
export function SegmentHighlight({ x, y, width, height, color, radius }: { x: number; y: number; width: number; height: number; color: string; radius: number }) {
  const left = useSharedValue(x), top = useSharedValue(y);
  useEffect(() => { left.set(withTiming(x, Motion.value)); top.set(withTiming(y, Motion.value)); }, [left, top, x, y]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: left.get() }, { translateY: top.get() }] }));
  return <Animated.View pointerEvents="none" accessible={false} style={[{ position: 'absolute', left: 0, top: 0, width, height, borderRadius: radius, backgroundColor: color, boxShadow: '0px 1px 3px rgba(0,0,0,0.22)' }, slide]} />;
}
