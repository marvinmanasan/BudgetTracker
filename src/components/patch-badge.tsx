import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import type { PatchId } from '../types/daily';
import { PatchCloth, PatchStitches } from './patch-art';

// Sewing: the loose patch settles, then its stitches go around. Only transforms move, so nothing
// is painted again. The numbers are from the approved drawing.
const SETTLE = { duration: 240, easing: Easing.bezier(0.16, 1, 0.3, 1) };
const AROUND = { duration: 900, easing: Easing.linear };
const AROUND_WAIT = 180;

/** One half of the ring. A window that turns shows it bit by bit; the ring inside turns back, so it stands still. */
function HalfRing({ size, right, done }: { size: number; right: boolean; done: SharedValue<number> }) {
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${Math.min(180, Math.max(0, done.get() * 360 - (right ? 0 : 180))) - (right ? 180 : 0)}deg` }] }));
  const back = useAnimatedStyle(() => ({ transform: [{ rotate: `${(right ? 180 : 0) - Math.min(180, Math.max(0, done.get() * 360 - (right ? 0 : 180)))}deg` }] }));
  const half = size / 2;
  return <View style={[styles.window, { left: right ? half : 0, width: half, height: size }]}>
    <Animated.View style={[styles.layer, { left: right ? -half : 0, width: size, height: size }, turn]}>
      <View style={[styles.window, { left: half, width: half, height: size }]}>
        <Animated.View style={[styles.layer, { left: -half, width: size, height: size }, back]}><PatchStitches size={size} /></Animated.View>
      </View>
    </Animated.View>
  </View>;
}

function MovingPatch({ id, sewn, size }: { id: PatchId; sewn: boolean; size: number }) {
  const settled = useSharedValue(sewn ? 1 : 0), done = useSharedValue(sewn ? 1 : 0);
  useEffect(() => {
    settled.set(withTiming(sewn ? 1 : 0, SETTLE));
    // Not saved after all: the stitches are gone at once.
    done.set(sewn ? withDelay(AROUND_WAIT, withTiming(1, AROUND)) : 0);
  }, [sewn, settled, done]);
  const pose = useAnimatedStyle(() => ({ transform: [{ translateY: -3 * (1 - settled.get()) }, { rotate: `${-9 * (1 - settled.get())}deg` }] }));
  const high = useAnimatedStyle(() => ({ opacity: 1 - settled.get() })), low = useAnimatedStyle(() => ({ opacity: settled.get() }));
  return <Animated.View style={pose}>
    <Animated.View style={[styles.shadow, { borderRadius: size }, styles.lifted, high]} />
    <Animated.View style={[styles.shadow, { borderRadius: size }, styles.flat, low]} />
    <PatchCloth id={id} size={size} />
    <HalfRing size={size} right done={done} />
    <HalfRing size={size} right={false} done={done} />
  </Animated.View>;
}

/** An earned patch. loose at first: the one that can be sewn while the screen shows it. The others are still. */
export const PatchBadge = memo(function PatchBadge({ id, sewn, moving, size = 88 }: { id: PatchId; sewn: boolean; moving: boolean; size?: number }) {
  return <View pointerEvents="none" accessible={false} style={{ width: size, height: size }}>
    {moving ? <MovingPatch id={id} sewn={sewn} size={size} /> : <>
      <View style={[styles.shadow, { borderRadius: size }, styles.flat]} />
      <PatchCloth id={id} size={size} />
      <View style={styles.layer}><PatchStitches size={size} /></View>
    </>}
  </View>;
});

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, left: 0 },
  window: { position: 'absolute', top: 0, overflow: 'hidden' },
  // Inside the edge of the patch, so only its soft shadow is seen.
  shadow: { position: 'absolute', left: '6%', right: '6%', top: '6%', bottom: '6%' },
  flat: { boxShadow: '0px 1px 2px rgba(0,0,0,0.45)' },
  lifted: { boxShadow: '0px 6px 10px rgba(0,0,0,0.4)' },
});
