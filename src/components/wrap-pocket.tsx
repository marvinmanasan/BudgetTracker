import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { usePocketLook } from '../hooks/use-pocket-look';
import { interactionSound } from '../services/feedback';
import { PocketFace } from './pocket';
import { RECEIPT } from './wrap-receipt';

const SLIDE = { duration: 760, easing: Easing.bezier(0.16, 1, 0.3, 1) };
const FACE = 230;
const CLIP = 22; // the paper ends inside the corners of the pocket
const PEEK = 8; // what still shows of a paper that is tucked in

/** A pocket with a paper in it. Tapping the pocket slides the paper out or tucks it back. */
export function WrapPocket({ width, open, word, label, disabled, onPress, children }: {
  width: number; open: boolean; word: string; label: string; disabled: boolean; onPress: () => void; children: ReactNode;
}) {
  const look = usePocketLook();
  const [height, setHeight] = useState(0);
  const [words, setWords] = useState(0);
  const face = Math.max(FACE, words + 96);
  // The paper starts tucked in, so opening the screen pulls it out.
  const out = useSharedValue(0);
  useEffect(() => { if (height) out.set(withTiming(open ? 1 : 0, SLIDE)); }, [height > 0, open, out]); // eslint-disable-line react-hooks/exhaustive-deps
  const tucked = Math.max(0, height - RECEIPT.tucked - RECEIPT.bottom - RECEIPT.top - PEEK);
  // Not measured yet: out of sight, so it never shows before it slides.
  const slide = useAnimatedStyle(() => ({ opacity: height ? 1 : 0, transform: [{ translateY: (1 - out.get()) * tucked }] }), [height, tucked]);
  return <View style={styles.stage}>
    <View style={[styles.clip, { paddingBottom: face - RECEIPT.tucked - RECEIPT.bottom - CLIP }]}>
      <Animated.View onLayout={({ nativeEvent }) => setHeight(nativeEvent.layout.height)} style={slide}>
        <View accessibilityElementsHidden={!open} importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}>{children}</View>
      </Animated.View>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded: open, disabled }} disabled={disabled}
      onPress={() => { interactionSound(open ? 'close' : 'open'); onPress(); }}
      style={({ pressed }) => [styles.pocket, { marginTop: CLIP - face, height: face }, pressed && styles.pressed]}>
      <PocketFace width={width} height={face} look={look} />
      <Text onLayout={({ nativeEvent }) => setWords(Math.ceil(nativeEvent.layout.height))} style={[styles.word, { color: look.text }]}>{word}</Text>
    </Pressable>
  </View>;
}

/** The empty pocket, before the first wrap. */
export function EmptyWrapPocket({ width, word }: { width: number; word: string }) {
  const look = usePocketLook();
  const [words, setWords] = useState(0);
  const face = Math.max(FACE, words + 96);
  return <View style={[styles.empty, { height: face }]}>
    <PocketFace width={width} height={face} look={look} />
    <Text onLayout={({ nativeEvent }) => setWords(Math.ceil(nativeEvent.layout.height))} style={[styles.word, { color: look.text }]}>{word}</Text>
  </View>;
}

const styles = StyleSheet.create({
  stage: { marginTop: -8 },
  clip: { overflow: 'hidden' },
  // The word stands 1 below the middle, as drawn.
  pocket: { paddingTop: 2, alignItems: 'center', justifyContent: 'center' },
  empty: { marginTop: 8, alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.985 }] },
  word: { maxWidth: '80%', fontSize: 16, lineHeight: 24, fontWeight: '600', textAlign: 'center' },
});
