import { useEffect, type PropsWithChildren } from 'react';
import { Pressable, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Motion } from '../constants/motion';

const PUSHED = Motion.pressWide.look.transform[0].scale;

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

export const PressableMoves = Animated.createAnimatedComponent(Pressable);

/** Pushes a button in on touch-down and back on release, on the UI thread and without drawing it again. For PressableMoves. */
export function usePushIn() {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return {
    style,
    onPressIn: () => { scale.set(withTiming(PUSHED, Motion.pushIn)); },
    onPressOut: () => { scale.set(withTiming(1, Motion.pushIn)); },
  };
}

const MESSAGE = Motion.message;
/** Leaves the way it came: down and out. */
function messageOut() {
  'worklet';
  return {
    initialValues: { opacity: 1, transform: [{ translateY: 0 }] },
    animations: { opacity: withTiming(0, MESSAGE.fade), transform: [{ translateY: withTiming(MESSAGE.from, MESSAGE.move) }] },
  };
}

/** The moving box of a floating message: it comes up from below and fades in. With Reduce Motion it is simply there. */
export function MessageMotion({ style, children, ...props }: ViewProps) {
  const opacity = useSharedValue(0), down = useSharedValue<number>(MESSAGE.from);
  useEffect(() => { opacity.set(withTiming(1, MESSAGE.fade)); down.set(withTiming(0, MESSAGE.move)); }, [down, opacity]);
  const move = useAnimatedStyle(() => ({ opacity: opacity.get(), transform: [{ translateY: down.get() }] }));
  // The leaving movement has its own box: one view cannot take its place from both.
  return <Animated.View {...props} exiting={messageOut}><Animated.View style={[style, move]}>{children}</Animated.View></Animated.View>;
}
