import { memo, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, Extrapolation, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

// The bamboo coin bank. The bamboo, its window and the coins inside are three still drawings; only
// the coins slide behind the window. The two halves are drawn once it is broken open.

export const ALKANSYA = { width: 130, height: 320 } as const;
/** The falling coin reaches the slot before the coins inside rise and the amount counts. */
export const COIN_LANDS_MS = 300;
const RISE = 230; // how far the coins go from empty to full
const WINDOW = { left: 51, top: 55, width: 28, height: 228 } as const;
const settle = Easing.bezier(0.16, 1, 0.3, 1);
const COIN_FALL = { duration: 420, easing: Easing.bezier(0.5, 0, 0.9, 0.6) };
const LEVEL = { duration: 600, easing: settle };
const BREAK = { duration: 700, easing: settle }, SPILL = { duration: 200 }, SPILL_WAIT = 160;

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const CANE = [[0, '#9A7429'], [0.22, '#D8B566'], [0.45, '#E9CD89'], [0.75, '#C79F4C'], [1, '#86641F']] as const;
const CaneColor = ({ id }: { id: string }) => <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
  {CANE.map(([at, color]) => <Stop key={at} offset={at} stopColor={color} />)}
</LinearGradient>;

const BANDS = [92, 184, 276];
const Cane = () => <>
  <Rect x={13} y={24} width={104} height={280} rx={8} fill="url(#cane)" />
  {[24, 40, 56, 74, 92, 106].map((x, at) => <Path key={x} d={`M${x} 30V300`} stroke="#5C4312" strokeOpacity={at % 2 ? 0.1 : 0.16} strokeWidth={1} />)}
  {BANDS.map(y => <G key={y}>
    <Path d={`M11 ${y}Q65 ${y + 12} 119 ${y}`} stroke="#6B4F18" strokeWidth={5} {...line} />
    <Path d={`M12 ${y - 4}Q65 ${y + 8} 118 ${y - 4}`} stroke="#F2DBA0" strokeWidth={2.5} {...line} />
  </G>)}
  <Ellipse cx={65} cy={24} rx={52} ry={13} fill="#EBCF90" stroke="#8A6A25" strokeWidth={2} />
  <Ellipse cx={65} cy={24} rx={40} ry={8.5} fill="none" stroke="#C6A256" strokeWidth={1.5} />
  <Rect x={46} y={21} width={38} height={6} rx={3} fill="#3B2A0C" />
  <Rect x={50} y={54} width={30} height={230} rx={15} fill="#33240B" />
</>;
const WindowEdge = () => <>
  <Rect x={50} y={54} width={30} height={230} rx={15} fill="none" stroke="#5C4312" strokeWidth={2.5} />
  <Path d="M54 70V268" stroke="#FFFFFF" strokeOpacity={0.18} strokeWidth={2} {...line} />
</>;

const FlatCoin = ({ x, y, r }: { x: number; y: number; r: number }) => <>
  <Ellipse cx={x} cy={y + 3} rx={r} ry={4.5} fill="#8E6A1E" />
  <Ellipse cx={x} cy={y} rx={r} ry={4.5} fill="#E9C25C" />
  <Ellipse cx={x} cy={y} rx={r - 3.5} ry={2.5} fill="none" stroke="#A67C22" strokeWidth={1} />
</>;
const STACK = Array.from({ length: 30 }, (_, at) => ({ x: [67, 65, 66, 63][at % 4], y: 551 - 9 * at }));
/** At level 0 the top coin lies just under the window. */
const Stack = () => STACK.map(coin => <FlatCoin key={coin.y} {...coin} r={11} />);
const PILE = [[30, 300], [52, 303], [76, 301], [98, 303], [40, 292], [64, 293], [88, 292], [52, 284], [76, 284], [64, 276]];

const box = { width: ALKANSYA.width, height: ALKANSYA.height, viewBox: `0 0 ${ALKANSYA.width} ${ALKANSYA.height}` };

const Shadow = memo(function Shadow({ dark }: { dark: boolean }) {
  return <Svg {...box} style={styles.layer}><Ellipse cx={65} cy={306} rx={62} ry={9} fill="#000000" fillOpacity={dark ? 0.5 : 0.2} /></Svg>;
});
const Bamboo = memo(function Bamboo() {
  return <Svg {...box} style={styles.layer}><Defs><CaneColor id="cane" /></Defs><Cane /></Svg>;
});
const Glass = memo(function Glass() { return <Svg {...box} style={styles.layer}><WindowEdge /></Svg>; });

/** Coins behind the window. */
const Level = memo(function Level({ level, wait }: { level: number; wait: number }) {
  const up = useSharedValue(level);
  useEffect(() => { up.set(withDelay(wait, withTiming(level, LEVEL))); }, [level, up, wait]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: -RISE * up.get() }] }));
  return <View style={styles.window}>
    <Animated.View style={[styles.stack, slide]}><Svg width={28} height={275} viewBox="51 285 28 275"><Stack /></Svg></Animated.View>
  </View>;
});

/** One coin for each tap. It falls behind the lid. */
const FallingCoin = memo(function FallingCoin({ drops }: { drops: number }) {
  const still = useReducedMotion();
  const at = useSharedValue(1), last = useRef(drops);
  useEffect(() => {
    if (drops === last.current) return;
    last.current = drops;
    if (still) return;
    at.set(0);
    at.set(withTiming(1, COIN_FALL));
  }, [at, drops, still]);
  const fall = useAnimatedStyle(() => {
    const done = at.get(), stops = [0, 0.2, 0.92, 1];
    return {
      opacity: done >= 1 ? 0 : interpolate(done, stops, [0, 1, 1, 0], Extrapolation.CLAMP),
      transform: [{ translateY: interpolate(done, stops, [-34, -24, 22, 26]) }, { scaleY: interpolate(done, stops, [1, 1, 0.4, 0.2]) }],
    };
  });
  return <Animated.View style={[styles.coin, fall]}>
    <Svg width={34} height={34} viewBox="48 -17 34 34">
      <Circle cx={65} cy={0} r={15} fill="#E9C25C" stroke="#A67C22" strokeWidth={2.5} />
      <Path d="M61.5 7V-6h4.5a3.5 3.5 0 0 1 0 7h-4.5M58.5 -3.5h12M58.5 -0.5h12" stroke="#6E4F0E" strokeWidth={1.6} {...line} />
    </Svg>
  </Animated.View>;
});

const HALVES = { left: 'M-10 -10H64L68 60L61 120L68 180L62 250L66 330H-10Z', right: 'M140 -10H64L68 60L61 120L68 180L62 250L66 330H140Z' };
const Half = memo(function Half({ side, level }: { side: 'left' | 'right'; level: number }) {
  return <Svg {...box}>
    <Defs><CaneColor id="cane" /><ClipPath id={side}><Path d={HALVES[side]} /></ClipPath>
      <ClipPath id="window"><Rect x={WINDOW.left} y={WINDOW.top} width={WINDOW.width} height={WINDOW.height} rx={14} /></ClipPath></Defs>
    <G clipPath={`url(#${side})`}><Cane /><G clipPath="url(#window)"><G transform={`translate(0 ${-RISE * level})`}><Stack /></G></G><WindowEdge /></G>
  </Svg>;
});

const Broken = memo(function Broken({ level, play }: { level: number; play: boolean }) {
  const open = useSharedValue(play ? 0 : 1), spilled = useSharedValue(play ? 0 : 1);
  useEffect(() => { open.set(withTiming(1, BREAK)); spilled.set(withDelay(SPILL_WAIT, withTiming(1, SPILL))); }, [open, spilled]);
  const left = useAnimatedStyle(() => ({ transform: [{ translateX: -5 * open.get() }, { rotate: `${-3.5 * open.get()}deg` }] }));
  const right = useAnimatedStyle(() => ({ transform: [{ translateX: 5 * open.get() }, { rotate: `${3.5 * open.get()}deg` }] }));
  const pile = useAnimatedStyle(() => ({ opacity: spilled.get() }));
  return <>
    <Animated.View style={[styles.layer, pile]}><Svg {...box}>{PILE.map(([x, y]) => <FlatCoin key={`${x}-${y}`} x={x} y={y} r={14} />)}</Svg></Animated.View>
    <Animated.View style={[styles.layer, styles.foot, left]}><Half side="left" level={level} /></Animated.View>
    <Animated.View style={[styles.layer, styles.foot, right]}><Half side="right" level={level} /></Animated.View>
  </>;
});

export type AlkansyaProps = {
  /** 0 to 1. */
  level: number; broken?: boolean; dark: boolean;
  /** Counts the coins that were tapped: one more makes a coin fall. */
  drops?: number;
  /** It was broken open just now, so the halves part. Otherwise they lie apart from the start. */
  playBreak?: boolean;
  /** The drawing gets smaller on a narrow phone. */
  scale?: number;
  accessibilityLabel: string; valueText?: string;
};

/** The big alkansya. Nothing moves until a coin is dropped, its level changes or it is broken open. */
export const Alkansya = memo(function Alkansya({ level, broken = false, dark, drops = 0, playBreak = false, scale = 1, accessibilityLabel, valueText }: AlkansyaProps) {
  // Only a level that rises after a coin waits for that coin to land.
  const [seen, setSeen] = useState({ drops, level, wait: 0 });
  let now = seen;
  if (seen.level !== level) {
    now = { drops, level, wait: drops !== seen.drops && level > seen.level ? COIN_LANDS_MS : 0 };
    setSeen(now);
  }
  return <View accessible accessibilityRole={valueText ? 'progressbar' : 'image'} accessibilityLabel={accessibilityLabel}
    accessibilityValue={valueText ? { min: 0, max: 100, now: Math.floor(level * 100), text: valueText } : undefined}
    style={{ width: ALKANSYA.width * scale, height: ALKANSYA.height * scale }}>
    <View style={[styles.drawing, scale !== 1 && { transform: [{ scale }] }]}>
      <Shadow dark={dark} />
      {broken ? <Broken level={level} play={playBreak} /> : <>
        <FallingCoin drops={drops} />
        <Bamboo />
        <Level level={level} wait={now.wait} />
        <Glass />
      </>}
    </View>
  </View>;
});

const MiniCane = memo(function MiniCane() {
  return <Svg width={24} height={48} viewBox="0 0 24 48">
    <Defs><CaneColor id="mini-cane" /></Defs>
    <Rect x={2} y={4} width={20} height={43} rx={2.5} fill="url(#mini-cane)" />
    <Path d="M1.5 17Q12 19.5 22.5 17M1.5 33Q12 35.5 22.5 33" stroke="#6B4F18" strokeWidth={1.8} {...line} />
    <Ellipse cx={12} cy={4} rx={10} ry={3} fill="#EBCF90" stroke="#8A6A25" strokeWidth={1} />
    <Rect x={8.5} y={9} width={7} height={35} rx={3.5} fill="#33240B" />
  </Svg>;
});
const MiniStack = memo(function MiniStack() {
  return <Svg width={6} height={36} viewBox="9 43.5 6 36">
    <Rect x={9} y={43.5} width={6} height={36} fill="#E9C25C" />
    <Path d={Array.from({ length: 11 }, (_, at) => `M9 ${46.5 + 3 * at}H15`).join('')} stroke="#A67C22" strokeWidth={1} />
  </Svg>;
});
/** The small one on a goal. Its coins rise with the big one's. */
export const MiniAlkansya = memo(function MiniAlkansya({ level }: { level: number }) {
  const up = useSharedValue(level);
  useEffect(() => { up.set(withTiming(level, LEVEL)); }, [level, up]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: -34 * up.get() }] }));
  return <View accessible={false}>
    <MiniCane />
    <View style={styles.miniWindow}><Animated.View style={[styles.miniStack, slide]}><MiniStack /></Animated.View></View>
  </View>;
});

/** A finished goal in the list. */
export const BrokenAlkansya = memo(function BrokenAlkansya({ background }: { background: string }) {
  return <View accessible={false} style={[styles.tile, { backgroundColor: background }]}><Svg width={40} height={40}>
    <G transform="rotate(-9 17 34)">
      <Path d="M9 9Q9 7 11 7H17L15.5 12L18 17L15.5 23L17.5 28L16.5 34H11Q9 34 9 32Z" fill="#D8B566" /><Path d="M9 14.5H16.5M9 25H16.5" stroke="#6B4F18" strokeWidth={2} />
    </G>
    <G transform="rotate(9 23 34)">
      <Path d="M31 9Q31 7 29 7H23L21.5 12L24 17L21.5 23L23.5 28L22.5 34H29Q31 34 31 32Z" fill="#C79F4C" /><Path d="M22.5 14.5H31M22 25H31" stroke="#6B4F18" strokeWidth={2} />
    </G>
    {[33, 30, 27].map(y => <G key={y}><Ellipse cx={20} cy={y + 1} rx={5} ry={2.2} fill="#8E6A1E" /><Ellipse cx={20} cy={y} rx={5} ry={2.2} fill="#F2D27A" /></G>)}
  </Svg></View>;
});

const styles = StyleSheet.create({
  drawing: { width: ALKANSYA.width, height: ALKANSYA.height, transformOrigin: 'top left' },
  layer: { position: 'absolute', left: 0, top: 0 },
  window: { position: 'absolute', ...WINDOW, borderRadius: 14, overflow: 'hidden' },
  stack: { position: 'absolute', left: 0, top: 230 },
  miniWindow: { position: 'absolute', left: 9, top: 9.5, width: 6, height: 34, borderRadius: 3, overflow: 'hidden' },
  miniStack: { position: 'absolute', left: 0, top: 34 },
  coin: { position: 'absolute', left: 48, top: -17 },
  // Where the halves stand while they fall apart.
  foot: { transformOrigin: [65, 304, 0] },
  tile: { width: 40, height: 40, borderRadius: 12, overflow: 'hidden' },
});
