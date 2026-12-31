import { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Motion } from '../constants/motion';
import { FLOAT_SHADOW, messageColors } from '../constants/raised';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { interactionSound } from '../services/feedback';

/** The message of quick add, with only Undo in it. It comes up and fades out again; the screen decides where. message: '' while there is none. */
export const UndoMessage = memo(function UndoMessage({ message, strong = '', bottom, onUndo, onDismiss }: { message: string; /** A bold line under it. */ strong?: string; bottom: number; onUndo?: () => void; /** The message stays until it is tapped. */ onDismiss?: () => void }) {
  const { colors: C } = useBulsaLook();
  const colors = messageColors(C);
  const { screenPadding } = useResponsive(), still = useReducedMotion();
  // What it said last stays readable while it fades out.
  const [last, setLast] = useState({ message, strong, undo: !!onUndo });
  if (message && (message !== last.message || strong !== last.strong || !!onUndo !== last.undo)) setLast({ message, strong, undo: !!onUndo });
  const y = useSharedValue(message ? 0 : 12), opacity = useSharedValue(message ? 1 : 0);
  const shown = !!message;
  useEffect(() => {
    y.set(still ? 0 : withTiming(shown ? 0 : Motion.message.from, Motion.message.move));
    opacity.set(still ? Number(shown) : withTiming(Number(shown), Motion.fade));
  }, [shown, still, y, opacity]);
  const look = useAnimatedStyle(() => ({ opacity: opacity.get(), transform: [{ translateY: y.get() }] }));
  const said = message || last.message, bold = message ? strong : last.strong, undo = message ? !!onUndo : last.undo;
  return <Animated.View pointerEvents={shown ? 'auto' : 'none'} accessibilityElementsHidden={!shown} importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
    style={[styles.bar, { bottom, left: screenPadding, right: screenPadding, backgroundColor: colors.face }, look]}>
    <Text accessibilityRole="alert" accessibilityLiveRegion="polite" accessibilityHint={onDismiss && 'Tap to dismiss'} onPress={onDismiss} style={[styles.message, !!bold && styles.two, { color: colors.ink }]}>{said}{!!bold && <Text style={styles.strong}>{`\n${bold}`}</Text>}</Text>
    {undo && <Pressable accessibilityRole="button" accessibilityLabel="Undo" disabled={!shown} onPress={() => { onUndo?.(); interactionSound('undo'); }}
      style={({ pressed }) => [styles.undo, pressed && styles.pressed]}>
      <Text style={[styles.undoText, { color: colors.ink }]}>Undo</Text>
    </Pressable>}
  </Animated.View>;
});

const styles = StyleSheet.create({
  bar: {
    position: 'absolute', maxWidth: 552, marginHorizontal: 'auto', minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingLeft: 16, paddingRight: 4, borderRadius: 24, boxShadow: FLOAT_SHADOW,
  },
  message: { flex: 1, minWidth: 0, paddingVertical: 6, fontSize: 14, lineHeight: 20, fontWeight: '500' },
  two: { paddingVertical: 10 },
  strong: { fontWeight: '700' },
  undo: { minWidth: 48, minHeight: 48, paddingHorizontal: 12, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  undoText: { fontSize: 14, lineHeight: 20, fontWeight: '700', textDecorationLine: 'underline' },
  pressed: { opacity: 0.7 },
});
