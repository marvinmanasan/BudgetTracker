import { useEffect, useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { PocketLook } from '../constants/fabrics';
import { BILLS_ABOVE } from './bills';
import { CapizGlow } from './capiz-art';
import { Pocket, PocketFace, pocketShape } from './pocket';

/** One fabric turning into another. */
export const FABRIC_FADE = { duration: 260, easing: Easing.bezier(0.25, 0.1, 0.25, 1) } as const;

function NewFace({ look, width, height }: { look: PocketLook; width: number; height: number }) {
  const seen = useSharedValue(0);
  useEffect(() => { seen.set(withTiming(1, FABRIC_FADE)); }, [seen]);
  const fade = useAnimatedStyle(() => ({ opacity: seen.get() }));
  // The pocket below already throws the shadow.
  const face = useMemo(() => ({ ...look, shadow: 'transparent' }), [look]);
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { top: BILLS_ABOVE }, fade]}>
    <PocketFace look={face} width={width} height={height} />
    {!look.image && <CapizGlow width={width} shape={pocketShape(width, height)} dark={look.dark} hidden={false} />}
  </Animated.View>;
}

/** The pocket above the fabrics. Another fabric fades in over the one before it. */
export function ChosenPocket({ look, width, height }: { look: PocketLook; width: number; height: number }) {
  const [now, setNow] = useState({ look, before: null as PocketLook | null, turn: 0 });
  if (now.look !== look) setNow({ look, before: now.look, turn: now.turn + 1 });
  return <>
    <Pocket look={now.before ?? look} width={width} minHeight={height} hidden={false} />
    {now.before && <NewFace key={now.turn} look={now.look} width={width} height={height} />}
  </>;
}
