import { usePathname } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MESSAGE_SHADOW, messageColors } from '../constants/raised';
import { useMoneyHidden } from '../hooks/money-privacy';
import { dismissSavingsUndo, undoSavings, useSavingsTaps } from '../hooks/savings-undo';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { interactionSound } from '../services/feedback';

const SAVINGS_SCREENS = ['/savings', '/savings-goal', '/record-savings'];
const RISE = { duration: 240, easing: Easing.bezier(0.16, 1, 0.3, 1) }, SHOW = { duration: 160 };

// "₱500 saved to Emergency fund." with Undo. Hosted once in the root layout, above every screen, so
// it stays while the user changes screens.
export function SavingsUndoHost() {
  const { undo, undoing, undoError } = useSavingsTaps();
  const path = usePathname();
  const hidden = useMoneyHidden();
  const insets = useSafeAreaInsets();
  const { screenPadding } = useResponsive();
  if (!undo) return null;
  // Real amounts on the savings screens only; elsewhere the message follows the hide switch.
  const text = hidden && !SAVINGS_SCREENS.includes(path) ? undo.quietMessage : undo.message;
  // Savings has no pinned button. On the other screens the bar stays above the tabs and the pinned buttons.
  return <View pointerEvents="box-none" style={[styles.place, { left: screenPadding, right: screenPadding, bottom: insets.bottom + (path === '/savings' ? 24 : 96) }]}>
    <Bar text={text} error={undoError} busy={undoing} />
  </View>;
}

/** It slides in once. The next coin only changes its words. */
function Bar({ text, error, busy }: { text: string; error: string; busy: boolean }) {
  const { colors: C, dark } = useBulsaTheme();
  const { face, ink, muted } = messageColors(C, dark);
  const up = useSharedValue(12), shown = useSharedValue(0);
  useEffect(() => { up.set(withTiming(0, RISE)); shown.set(withTiming(1, SHOW)); }, [shown, up]);
  const slide = useAnimatedStyle(() => ({ opacity: shown.get(), transform: [{ translateY: up.get() }] }));
  return <Animated.View accessibilityRole="alert" style={[styles.bar, { backgroundColor: face }, slide]}>
    <Pressable accessibilityRole="button" accessibilityLabel={`${text} Dismiss.`} accessibilityState={{ disabled: busy }} disabled={busy}
      onPress={() => { interactionSound('close'); dismissSavingsUndo(); }} style={styles.words}>
      <Text accessibilityLiveRegion="polite" style={[styles.text, { color: ink }]}>{text}</Text>
      {!!error && <Text accessibilityLiveRegion="polite" style={[styles.text, { color: muted }]}>{error}</Text>}
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel="Undo" accessibilityState={{ disabled: busy, busy }} disabled={busy}
      onPress={() => { interactionSound('undo'); void undoSavings(); }} style={({ pressed }) => [styles.undo, (pressed || busy) && { opacity: 0.7 }]}>
      <Text style={[styles.text, styles.undoText, { color: ink }]}>Undo</Text>
    </Pressable>
  </Animated.View>;
}

const styles = StyleSheet.create({
  place: { position: 'absolute', alignItems: 'center' },
  bar: { width: '100%', maxWidth: 552, minHeight: 48, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 4, borderRadius: 16, boxShadow: MESSAGE_SHADOW },
  words: { flex: 1, minWidth: 0, minHeight: 48, justifyContent: 'center', paddingVertical: 4 },
  text: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
  undo: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 12 },
  undoText: { fontWeight: '700', textDecorationLine: 'underline' },
});
