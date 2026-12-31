import { memo, useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, G, Image, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { PocketLook } from '../constants/fabrics';
import { Motion } from '../constants/motion';
import type { MoneyMove, MoneyMoveKind } from '../hooks/money-moved';
import { useMoneyHidden } from '../hooks/money-privacy';

// The Total Budget pocket: a still, memoized face with the bills and the find paper behind its lip.
// The grain is a repeating picture inside the same Svg as the stitches. An Svg is painted once into
// one bitmap and then only copied, so this costs one bitmap. A repeating Image would need a second
// one of the same size, and cannot follow the curved lip.

/** Width the approved drawings were made at. The bills keep their size and stay in the middle. */
const DRAWN_WIDTH = 342;
const CORNER = 30;
const LIP = 20; // pull of the lip curve: the opening dips half of this
const ABOVE = 3; // room over the face for the shadow of the lip on the bills
export const POCKET_HEIGHT = { overview: 168, wallets: 228 } as const;

export function pocketShape(width: number, height: number, down = 0): string {
  const bottom = height + down, side = height - CORNER + down;
  return `M6 ${down} Q${width / 2} ${LIP + down} ${width - 6} ${down} Q${width} ${down} ${width} ${6 + down} V${side} Q${width} ${bottom} ${width - CORNER} ${bottom} H${CORNER} Q0 ${bottom} 0 ${side} V${6 + down} Q0 ${down} 6 ${down} Z`;
}

type Point = readonly [number, number];
function curveLength(from: Point, pull: Point, to: Point): number {
  let length = 0, last = from;
  for (let step = 1; step <= 100; step++) {
    const t = step / 100, u = 1 - t;
    const next: Point = [u * u * from[0] + 2 * u * t * pull[0] + t * t * to[0], u * u * from[1] + 2 * u * t * pull[1] + t * t * to[1]];
    length += Math.hypot(next[0] - last[0], next[1] - last[1]);
    last = next;
  }
  return length;
}

/** One sewn line, inset from the edge. The stitches are stretched a little so that a whole number of them goes around. */
export function pocketSeam(width: number, height: number, inset: number, pitch: number, gap: number): { path: string; dash: [number, number]; stitches: number } {
  const left = inset, right = width - inset, top = inset + 7, pull = top + LIP - 4, side = height - CORNER, bottom = height - inset;
  const path = `M${left} ${top} V${side} Q${left} ${bottom} ${CORNER} ${bottom} H${width - CORNER} Q${right} ${bottom} ${right} ${side} V${top} Q${width / 2} ${pull} ${left} ${top} Z`;
  const length = 2 * (side - top) + (width - 2 * CORNER)
    + 2 * curveLength([left, side], [left, bottom], [CORNER, bottom]) + curveLength([right, top], [width / 2, pull], [left, top]);
  const stitches = Math.round(length / pitch);
  return { path, dash: [Math.round((length / stitches - gap) * 1000) / 1000, gap], stitches };
}

function SewnLine({ width, height, inset, pitch, gap, thickness, look }: { width: number; height: number; inset: number; pitch: number; gap: number; thickness: number; look: PocketLook }) {
  const { path, dash } = pocketSeam(width, height, inset, pitch, gap);
  const line = { d: path, strokeDasharray: dash, strokeLinecap: 'round', fill: 'none' } as const;
  return <>
    <Path {...line} transform="translate(0 1.4)" stroke="#000000" strokeOpacity={0.38} strokeWidth={thickness + 0.6} />
    <Path {...line} stroke={look.thread} strokeWidth={thickness} />
    <Path {...line} transform={`translate(0 ${-thickness * 0.2})`} stroke={look.threadLight} strokeOpacity={0.9} strokeWidth={thickness * 0.36} />
  </>;
}

const RIVET_Y = 17;
function Rivet({ x, look, metal }: { x: number; look: PocketLook; metal: string }) {
  return <>
    <Circle cx={x} cy={RIVET_Y + 1.5} r={7} fill="#000000" fillOpacity={0.35} />
    <Circle cx={x} cy={RIVET_Y} r={7} fill={metal} />
    <Circle cx={x} cy={RIVET_Y} r={3.5} fill={look.metal[2]} fillOpacity={0.45} />
    <Circle cx={x} cy={RIVET_Y + 0.6} r={2.6} fill={metal} />
  </>;
}

const idOf = (look: PocketLook) => `${look.fabric}-${look.style}-${look.dark ? 'dark' : 'light'}`;

function Cloth({ id, look }: { id: string; look: PocketLook }) {
  if (!look.image) return null;
  return <Pattern id={id} width={look.imageSize} height={look.imageSize} patternUnits="userSpaceOnUse">
    <Image href={look.image} width={look.imageSize} height={look.imageSize} preserveAspectRatio="none" />
  </Pattern>;
}

/** The front of the pocket. Its props are plain values, so an amount or a bill never redraws it. */
export const PocketFace = memo(function PocketFace({ width, height, look }: { width: number; height: number; look: PocketLook }) {
  const shape = pocketShape(width, height);
  const cloth = `cloth-${idOf(look)}`, cut = `cut-${width}-${height}`, metal = `metal-${look.style}`;
  return <View pointerEvents="none" accessible={false} style={StyleSheet.absoluteFill}>
    <View style={[styles.shadow, { boxShadow: `0px 6px 16px ${look.shadow}` }]} />
    <Svg width={width} height={height + ABOVE} viewBox={`0 ${-ABOVE} ${width} ${height + ABOVE}`} style={styles.face}>
      <Defs>
        <Cloth id={cloth} look={look} />
        <ClipPath id={cut}><Path d={shape} /></ClipPath>
        {look.style === 'denim' && <RadialGradient id={metal} cx="0.35" cy="0.3" r="0.8">
          {look.metal.map((color, at) => <Stop key={color} offset={at / 2} stopColor={color} />)}
        </RadialGradient>}
      </Defs>
      <Path d={pocketShape(width, height, -1)} fill="none" stroke="#000000" strokeOpacity={0.1} strokeWidth={3} />
      <Path d={pocketShape(width, height, -1)} fill="none" stroke="#000000" strokeOpacity={0.12} strokeWidth={1} />
      <Path d={shape} fill={look.face} />
      {look.image && <Path d={shape} fill={`url(#${cloth})`} fillOpacity={look.imageOpacity} />}
      <G clipPath={`url(#${cut})`}>
        <Path d={shape} fill="none" stroke="#000000" strokeOpacity={0.3} strokeWidth={5} />
        <Path d={shape} transform="translate(0 1.5)" fill="none" stroke="#FFFFFF" strokeOpacity={0.28} strokeWidth={1.5} />
      </G>
      {look.style === 'denim' ? <>
        <SewnLine width={width} height={height} inset={7} pitch={10} gap={4.5} thickness={2} look={look} />
        <SewnLine width={width} height={height} inset={12} pitch={10} gap={4.5} thickness={2} look={look} />
        <Rivet x={12} look={look} metal={`url(#${metal})`} /><Rivet x={width - 12} look={look} metal={`url(#${metal})`} />
      </> : <SewnLine width={width} height={height} inset={10} pitch={14} gap={6} thickness={2.8} look={look} />}
    </Svg>
  </View>;
});

const roundedRect = (width: number, height: number, radius: number, down = 0) => {
  const r = Math.min(radius, width / 2, height / 2), bottom = height + down;
  return `M${r} ${down} H${width - r} A${r} ${r} 0 0 1 ${width} ${r + down} V${bottom - r} A${r} ${r} 0 0 1 ${width - r} ${bottom} H${r} A${r} ${r} 0 0 1 0 ${bottom - r} V${r + down} A${r} ${r} 0 0 1 ${r} ${down} Z`;
};

/** The same cloth as a plain panel: the week row, the month grid, the patches. Put it behind the content. */
export const FabricPanel = memo(function FabricPanel({ width, height, radius = 0, look }: { width: number; height: number; radius?: number; look: PocketLook }) {
  const shape = roundedRect(width, height, radius);
  const cloth = `panel-${idOf(look)}`, cut = `panel-cut-${width}-${height}-${radius}`;
  return <View pointerEvents="none" accessible={false} style={StyleSheet.absoluteFill}>
    <Svg width={width} height={height}>
      <Defs><Cloth id={cloth} look={look} /><ClipPath id={cut}><Path d={shape} /></ClipPath></Defs>
      <Path d={shape} fill={look.face} />
      {look.image && <Path d={shape} fill={`url(#${cloth})`} fillOpacity={look.imageOpacity} />}
      <G clipPath={`url(#${cut})`}>
        <Path d={`${shape} ${roundedRect(width, height, radius, 1)}`} fillRule="evenodd" fill="#FFFFFF" fillOpacity={0.16} />
        <Path d={`${shape} ${roundedRect(width, height, radius, -2)}`} fillRule="evenodd" fill="#000000" fillOpacity={0.25} />
      </G>
    </Svg>
  </View>;
});

// Peso bills behind the lip: 1000 blue, 500 yellow, 100 violet.
const BILLS = [
  { left: 70, top: -4, width: 150, color: '#8FB4DE', edge: 'rgba(46,92,147,0.55)' },
  { left: 128, top: -1, width: 150, color: '#EFCB6A', edge: 'rgba(138,100,16,0.55)' },
  { left: 100, top: 3, width: 140, color: '#C3A5DB', edge: 'rgba(106,70,145,0.55)' },
] as const;
const TUCKED = 34; // how far a bill goes down when amounts are hidden

function Bill({ at, middle, hidden }: { at: number; middle: number; hidden: boolean }) {
  const bill = BILLS[at];
  const down = useSharedValue(hidden ? TUCKED : 0);
  useEffect(() => { down.set(withDelay(at * Motion.tuckStagger, withTiming(hidden ? TUCKED : 0, Motion.tuck))); }, [at, down, hidden]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: down.get() }] }));
  return <Animated.View style={[styles.bill, { left: bill.left + middle, top: bill.top, width: bill.width, backgroundColor: bill.color }, slide]}>
    <View style={[styles.billEdge, { borderColor: bill.edge }]} />
  </Animated.View>;
}

const Bills = memo(function Bills({ width, hidden: own }: { width: number; hidden?: boolean }) {
  const switchedOff = useMoneyHidden();
  const middle = (width - DRAWN_WIDTH) / 2;
  return BILLS.map((_, at) => <Bill key={at} at={at} middle={middle} hidden={own ?? switchedOff} />);
});

type BillKind = Exclude<MoneyMoveKind, 'back'>;
export type PocketHandle = { /** Sends one bill out (expense) or in (income). */ play: (kind: BillKind) => void };

// The bill that leaves or arrives. Out of sight at rest.
const MovingBill = memo(function MovingBill({ width, move, ref }: { width: number; move?: MoneyMove | null; ref?: Ref<PocketHandle> }) {
  const way = useSharedValue(1), done = useSharedValue(1);
  const play = (kind: BillKind) => {
    way.set(kind === 'expense' ? 1 : -1);
    done.set(0);
    done.set(withTiming(1, Motion.bill[kind]));
  };
  useImperativeHandle(ref, () => ({ play }));
  // A move that is already there when the pocket appears was played before.
  const last = useRef(move?.id);
  useEffect(() => {
    if (!move || move.id === last.current) return;
    last.current = move.id;
    if (move.kind !== 'back') play(move.kind);
  });
  const fly = useAnimatedStyle(() => {
    const at = done.get(), out = way.get() > 0;
    const stops = out ? [0, 0.6, 1] : [0, 0.3, 1];
    const y = interpolate(at, stops, out ? [6, -50, -70] : [-72, -52, 6], Extrapolation.CLAMP);
    const turn = interpolate(at, stops, out ? [0, 5, 7] : [-7, -5, 0], Extrapolation.CLAMP);
    const seen = at >= 1 ? 0 : interpolate(at, stops, out ? [1, 1, 0] : [0, 1, 1], Extrapolation.CLAMP);
    return { opacity: seen, transform: [{ translateY: y }, { rotate: `${turn}deg` }] };
  });
  return <Animated.View style={[styles.moving, { left: 112 + (width - DRAWN_WIDTH) / 2 }, fly]}>
    <Svg width={118} height={52} viewBox="112 2 118 52">
      <Rect x={112} y={2} width={118} height={52} rx={3} fill="#C3A5DB" />
      <Rect x={116} y={6} width={110} height={44} rx={1} fill="none" stroke="#6A4691" strokeWidth={1} strokeOpacity={0.6} />
      <Circle cx={171} cy={28} r={13} fill="#6A4691" fillOpacity={0.2} />
      <Path d="M167 36V20h5a4.5 4.5 0 0 1 0 9h-5M163.5 23h15M163.5 26.5h15" fill="none" stroke="#4B2E6D" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  </Animated.View>;
});

/** One true fact on a small paper. text comes after the bold title, and must already hide its amounts when money is hidden. */
export type PocketFind = { title: string; text?: string; open: boolean; onPress: () => void };

const PAPER_LINE = 20;
const PAPER_AIR = 8; // between a tall paper and the line above it
const FindPaper = memo(function FindPaper({ find, width, room }: { find?: PocketFind | null; width: number; /** Set to how far the pocket must go down for this paper. */ room: SharedValue<number> }) {
  // The last text stays while its paper slides back in after the fact is gone.
  const [last, setLast] = useState(find ?? null);
  if (find && find !== last) setLast(find);
  const shown = find ?? last;
  const [textHeight, setTextHeight] = useState(PAPER_LINE), [line, setLine] = useState(PAPER_LINE);
  // Open: out by its own text. Closed, or no fact yet (null): a blank edge peeks out. A pocket without find has no paper.
  const y = find?.open ? -(textHeight + 16) : -8;
  const top = useSharedValue(y);
  // One line fits over the line above the pocket, which fades out for it. A taller paper needs its own room.
  const down = find?.open && textHeight > line ? textHeight - line + PAPER_AIR : 0;
  useEffect(() => {
    const wait = find?.open ? Motion.paperWait : 0;
    top.set(withDelay(wait, withTiming(y, Motion.paper)));
    room.set(withDelay(wait, withTiming(down, Motion.paper)));
  }, [down, find?.open, room, top, y]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: top.get() }] }));
  if (find === undefined) return null;
  return <Animated.View pointerEvents={find ? 'auto' : 'none'} accessibilityElementsHidden={!find} importantForAccessibility={find ? 'auto' : 'no-hide-descendants'}
    style={[styles.paper, { width: width - 48, height: textHeight + 44 }, slide]}>
    {shown && <Pressable accessibilityRole="button" accessibilityLabel={shown.open ? [shown.title, shown.text].filter(Boolean).join(' ') : 'Note from your pocket'}
      accessibilityState={{ expanded: shown.open }} hitSlop={{ top: shown.open ? 4 : 24 }} onPress={shown.onPress} style={styles.paperButton}>
      <Text onLayout={event => setTextHeight(Math.max(PAPER_LINE, Math.ceil(event.nativeEvent.layout.height)))} onTextLayout={event => { const first = event.nativeEvent.lines[0]; if (first) setLine(Math.ceil(first.height)); }}
        style={[styles.paperText, !shown.open && styles.blank]}><Text style={styles.paperTitle}>{shown.title}</Text>{shown.text ? ` ${shown.text}` : ''}</Text>
    </Pressable>}
  </Animated.View>;
});

const EYE = 'M480-320q75 0 127.5-52.5T660-500q0-75-52.500-127.500T480-680q-75 0-127.500 52.500T300-500q0 75 52.500 127.500T480-320Zm0-72q-45 0-76.500-31.500T372-500q0-45 31.500-76.500T480-608q45 0 76.500 31.500T588-500q0 45-31.500 76.500T480-392Zm0 192q-146 0-266-81.500T40-500q54-137 174-218.500T480-800q146 0 266 81.500T920-500q-54 137-174 218.500T480-200Zm0-80q113 0 207.500-59.500T832-500q-50-101-144.500-160.500T480-720q-113 0-207.500 59.500T128-500q50 101 144.500 160.500T480-280Z';

/** The eye in the corner of the face. Screen readers use this one; a tap anywhere on the pocket does the same. */
export const PocketEye = memo(function PocketEye({ look, onPress }: { look: PocketLook; onPress: () => void }) {
  const hidden = useMoneyHidden();
  return <Pressable accessibilityRole="button" accessibilityLabel={hidden ? 'Show amounts' : 'Hide amounts'} hitSlop={4} onPress={onPress} style={styles.eye}>
    <Svg width={24} height={24} viewBox="0 -960 960 960">
      <Path d={EYE} fill={look.icon} />
      {hidden && <Path d="M150-830L810-170" stroke={look.icon} strokeWidth={76} strokeLinecap="round" fill="none" />}
    </Svg>
  </Pressable>;
});

export type PocketProps = {
  /** From pocketLook(). */
  look: PocketLook;
  /** Room for the pocket, 272 to 552: useResponsive().contentWidth. */
  width: number;
  /** Height with normal text. It grows when the text on it needs more. */
  minHeight?: number;
  /** What is on the face. The labels go in one column with a gap of 8. */
  children?: ReactNode;
  /** Tap anywhere on the pocket. A button on the face keeps its own tap. */
  onPress?: () => void;
  /** From useMoneyMoved().playing: its bill plays once. */
  move?: MoneyMove | null;
  /** null: a blank paper waits behind the lip. Leave out for a pocket without one. */
  find?: PocketFind | null;
  /** Tucks the bills in. Leave out to follow the hide switch. */
  hidden?: boolean;
  ref?: Ref<PocketHandle>;
};

export function Pocket({ look, width, minHeight = POCKET_HEIGHT.overview, children, onPress, move, find, hidden, ref }: PocketProps) {
  const [height, setHeight] = useState(minHeight);
  const room = useSharedValue(0);
  const lower = useAnimatedStyle(() => ({ marginTop: room.get() }));
  const measure = (event: LayoutChangeEvent) => setHeight(Math.max(minHeight, Math.ceil(event.nativeEvent.layout.height)));
  // accessible={false}: the eye is the named button. This one only makes the whole pocket easy to hit.
  return <Animated.View style={[{ width, minHeight }, lower]}>
    <FindPaper find={find} width={width} room={room} />
    <Pressable accessible={false} disabled={!onPress} onPress={onPress} style={({ pressed }) => pressed && styles.pressed}>
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
        <Bills width={width} hidden={hidden} />
        <MovingBill width={width} move={move} ref={ref} />
      </View>
      <PocketFace width={width} height={Math.max(minHeight, height)} look={look} />
      <View onLayout={measure} style={[styles.content, { minHeight }]}>{children}</View>
    </Pressable>
  </Animated.View>;
}

const styles = StyleSheet.create({
  // Starts below the lip, and stays inside the corners of the face.
  shadow: { position: 'absolute', left: 0, right: 0, top: 24, bottom: 0, borderRadius: CORNER },
  face: { position: 'absolute', left: 0, top: -ABOVE },
  content: { paddingTop: 32, paddingHorizontal: 24, paddingBottom: 24, gap: 8 },
  // Scale only: seeing through a whole pocket would need an extra layer on every press.
  pressed: { transform: [{ scale: 0.985 }] },
  bill: { position: 'absolute', height: 56, borderRadius: 3 },
  billEdge: { position: 'absolute', left: 3.5, right: 3.5, top: 2.5, height: 51, borderWidth: 1, borderRadius: 1.5 },
  // Turns around the corner of the pocket, as in the drawing, so it leaves in a slight arc.
  moving: { position: 'absolute', top: 2, width: 118, height: 52, opacity: 0, transformOrigin: [-112, -2, 0] },
  paper: { position: 'absolute', left: 24, top: 0, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: '#FBF3E0', boxShadow: '0px 1px 3px rgba(0,0,0,0.3)' },
  paperButton: { flex: 1, paddingTop: 8, paddingHorizontal: 16 },
  paperText: { color: '#3A2A1E', fontSize: 14, lineHeight: PAPER_LINE },
  paperTitle: { fontWeight: '600' },
  blank: { opacity: 0 },
  eye: { position: 'absolute', right: 24, top: 32, width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.22)', boxShadow: 'inset 0px 1px 2px rgba(0,0,0,0.35), 0px 1px 0px rgba(255,255,255,0.14)' },
});
