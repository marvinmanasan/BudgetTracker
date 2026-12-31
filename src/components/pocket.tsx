import { memo, useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, G, Image, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';
import { BILL_COLORS, type PocketLook } from '../constants/fabrics';
import { Motion } from '../constants/motion';
import type { MoneyMove, MoneyMoveKind } from '../hooks/money-moved';
import { useMoneyHidden } from '../hooks/money-privacy';
import type { ThemeStyle } from '../lib/preferences';
import { Bills, BILLS_ABOVE, PESO } from './bills';
import { CapizFace, CapizGlow } from './capiz-art';

// The Total Budget pocket: a still, memoized face with the bills and the find paper behind its lip.
// The grain is a repeating picture inside the same Svg as the stitches. An Svg is painted once into
// one bitmap and then only copied, so this costs one bitmap. A repeating Image would need a second
// one of the same size, and cannot follow the curved lip.

const CORNER = 34;
const LIP = 20; // pull of the lip curve: the opening dips half of this
const ABOVE = 3; // room over the face for the shadow of the lip on the bills
/** Heights of the face. The bills take BILLS_ABOVE more. */
export const POCKET_HEIGHT = { overview: 170, wallets: 188 } as const;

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

type Seam = { path: string; length: number };
/** The line of a seam, inset from the edge. It starts at the middle of the lip, so its stitches mirror left and right. */
export function pocketSeam(width: number, height: number, inset: number): Seam {
  const middle = width / 2, left = inset, right = width - inset, top = inset + 2, low = top + 9.5, turn = 6, shoulder = top + 0.8;
  const round = CORNER - inset, side = height - CORNER, bottom = height - inset;
  const rightPull = (middle + width - 6 - inset) / 2, leftPull = (middle + inset + 6) / 2;
  const path = `M${middle} ${low} Q${rightPull} ${low} ${right - turn} ${shoulder} Q${right} ${top} ${right} ${top + turn} V${side} A${round} ${round} 0 0 1 ${width - CORNER} ${bottom} H${CORNER} A${round} ${round} 0 0 1 ${left} ${side} V${top + turn} Q${left} ${top} ${left + turn} ${shoulder} Q${leftPull} ${low} ${middle} ${low} Z`;
  const half = curveLength([middle, low], [rightPull, low], [right - turn, shoulder]) + curveLength([right - turn, shoulder], [right, top], [right, top + turn]);
  return { path, length: 2 * half + 2 * (side - top - turn) + Math.PI * round + width - 2 * CORNER };
}

/** Stitches and gaps, stretched a little so that a whole number of them goes around. */
export function evenStitches(length: number, dash: number, gap: number): { dashes: [number, number]; count: number } {
  const count = Math.round(length / (dash + gap)), stretch = length / (count * (dash + gap));
  return { dashes: [dash * stretch, gap * stretch], count };
}

function SewnLine({ seam: { path, length }, dash, gap, thickness, look }: { seam: Seam; dash: number; gap: number; thickness: number; look: PocketLook }) {
  const { dashes } = evenStitches(length, dash, gap);
  // The first stitch lies on the start of the line, half on each side.
  const line = { d: path, strokeDasharray: dashes, strokeDashoffset: dashes[0] / 2, strokeLinecap: 'round', fill: 'none' } as const;
  return <>
    <Path {...line} transform="translate(0 1.4)" stroke="#000000" strokeOpacity={0.38} strokeWidth={thickness + 0.6} />
    <Path {...line} stroke={look.thread} strokeWidth={thickness} />
    <Path {...line} transform="translate(0 -0.5)" stroke={look.threadLight} strokeOpacity={0.9} strokeWidth={thickness * 0.36} />
  </>;
}

/** The sewing of a theme: two thin lines on Denim, one on the others. */
export function Stitching({ seam, look }: { seam: (inset: number) => Seam; look: PocketLook }) {
  return look.style === 'denim' ? <>
    <SewnLine seam={seam(7)} dash={5.5} gap={4.5} thickness={2} look={look} />
    <SewnLine seam={seam(12.5)} dash={5.5} gap={4.5} thickness={2} look={look} />
  </> : <SewnLine seam={seam(10)} dash={8} gap={6} thickness={2.8} look={look} />;
}

// Copper, on the seam.
const RIVET_Y = 13;
function Rivet({ x }: { x: number }) {
  return <>
    <Circle cx={x} cy={RIVET_Y + 1.5} r={7} fill="#000000" fillOpacity={0.35} />
    <Circle cx={x} cy={RIVET_Y} r={7} fill="#C97A46" />
    <Circle cx={x - 1.6} cy={RIVET_Y - 2} r={3} fill="#FFDCC2" fillOpacity={0.75} />
  </>;
}

export const idOf = (look: PocketLook) => `${look.fabric}-${look.style}-${look.dark ? 'dark' : 'light'}`;

export function Cloth({ id, look }: { id: string; look: PocketLook }) {
  if (!look.image) return null;
  return <Pattern id={id} width={look.imageSize} height={look.imageSize} patternUnits="userSpaceOnUse">
    <Image href={look.image} width={look.imageSize} height={look.imageSize} preserveAspectRatio="none" />
  </Pattern>;
}

/** The front of the pocket. Its props are plain values, so an amount or a bill never redraws it. */
export const PocketFace = memo(function PocketFace({ width, height, look }: { width: number; height: number; look: PocketLook }) {
  const shape = pocketShape(width, height);
  const cloth = `cloth-${idOf(look)}`, cut = `cut-${width}-${height}`;
  return <View pointerEvents="none" accessible={false} style={StyleSheet.absoluteFill}>
    <View style={[styles.shadow, { boxShadow: `0px 6px 16px ${look.shadow}` }]} />
    <Svg width={width} height={height + ABOVE} viewBox={`0 ${-ABOVE} ${width} ${height + ABOVE}`} style={styles.face}>
      <Defs>
        <Cloth id={cloth} look={look} />
        <ClipPath id={cut}><Path d={shape} /></ClipPath>
      </Defs>
      {look.image ? <>
        <Path d={pocketShape(width, height, -1)} fill="none" stroke="#000000" strokeOpacity={0.1} strokeWidth={3} />
        <Path d={pocketShape(width, height, -1)} fill="none" stroke="#000000" strokeOpacity={0.12} strokeWidth={1} />
        <Path d={shape} fill={look.face} />
        <Path d={shape} fill={`url(#${cloth})`} fillOpacity={look.imageOpacity} />
        <G clipPath={`url(#${cut})`}>
          <Path d={shape} fill="none" stroke="#000000" strokeOpacity={0.3} strokeWidth={5} />
          <Path d={shape} transform="translate(0 1.5)" fill="none" stroke="#FFFFFF" strokeOpacity={0.28} strokeWidth={1.5} />
        </G>
        <Stitching seam={inset => pocketSeam(width, height, inset)} look={look} />
        {look.style === 'denim' && <><Rivet x={10} /><Rivet x={width - 10} /></>}
      </> : <>
        <Path d={shape} fill={look.face} />
        <G clipPath={`url(#${cut})`}>
          <CapizFace width={width} height={height} kind={look.dark ? 'glassDark' : 'glassLight'} />
          {/* The polished edge. Half of each line is cut off. */}
          <Path d={shape} fill="none" stroke="#FFFFFF" strokeOpacity={look.dark ? 0.26 : 1} strokeWidth={look.dark ? 2.4 : 3.2} />
          {!look.dark && <Path d={shape} fill="none" stroke="#0D201E" strokeOpacity={0.13} strokeWidth={1.4} />}
        </G>
      </>}
    </Svg>
  </View>;
});

export const roundedRect = (width: number, height: number, radius: number, down = 0) => {
  const r = Math.min(radius, width / 2, height / 2), bottom = height + down;
  return `M${r} ${down} H${width - r} A${r} ${r} 0 0 1 ${width} ${r + down} V${bottom - r} A${r} ${r} 0 0 1 ${width - r} ${bottom} H${r} A${r} ${r} 0 0 1 0 ${bottom - r} V${r + down} A${r} ${r} 0 0 1 ${r} ${down} Z`;
};

/** The light upper and dark lower edge of a flat piece. */
export function PieceEdge({ width, height, radius, light, dark, thick }: { width: number; height: number; radius: number; light: number; dark: number; thick: number }) {
  const shape = roundedRect(width, height, radius);
  return <>
    <Path d={`${shape} ${roundedRect(width, height, radius, thick)}`} fillRule="evenodd" fill="#FFFFFF" fillOpacity={light} />
    <Path d={`${shape} ${roundedRect(width, height, radius, -2)}`} fillRule="evenodd" fill="#000000" fillOpacity={dark} />
  </>;
}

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
        {!look.image && <CapizFace width={width} height={height} kind={look.dark ? 'panelDark' : 'panelLight'} />}
        <PieceEdge width={width} height={height} radius={radius} light={0.16} dark={look.image ? 0.25 : 0.06} thick={1} />
      </G>
    </Svg>
  </View>;
});

type BillKind = Exclude<MoneyMoveKind, 'back'>;
export type PocketHandle = { /** Sends one bill out (expense) or in (income). */ play: (kind: BillKind) => void };

// The bill that leaves or arrives. Out of sight at rest.
const MovingBill = memo(function MovingBill({ width, style, move, ref }: { width: number; style: ThemeStyle; move?: MoneyMove | null; ref?: Ref<PocketHandle> }) {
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
    const y = interpolate(at, stops, out ? [8, -64, -86] : [-88, -66, 8], Extrapolation.CLAMP);
    const turn = interpolate(at, stops, out ? [0, 5, 7] : [-7, -5, 0], Extrapolation.CLAMP);
    const seen = at >= 1 ? 0 : interpolate(at, stops, out ? [1, 1, 0] : [0, 1, 1], Extrapolation.CLAMP);
    return { opacity: seen, transform: [{ translateY: y }, { rotate: `${turn}deg` }] };
  });
  const { face, ink } = BILL_COLORS[style][2];
  return <Animated.View style={[styles.moving, { left: (width - 118) / 2 }, fly]}>
    <Svg width={118} height={52}>
      <Rect x={0.5} y={0.5} width={117} height={51} rx={5} fill={face} stroke={ink} strokeOpacity={0.55} />
      <Rect x={4} y={4} width={110} height={44} rx={2.5} fill="none" stroke={ink} strokeWidth={1} strokeOpacity={0.42} />
      <Circle cx={59} cy={26} r={13} fill="#FFFFFF" fillOpacity={0.42} stroke={ink} strokeOpacity={0.55} />
      <Path d={PESO} transform="translate(59 26) scale(0.8)" fill="none" stroke={ink} strokeOpacity={0.8} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  </Animated.View>;
});

/** One true fact on a small paper. text comes after the bold title, and must already hide its amounts when money is hidden. */
export type PocketFind = { title: string; text?: string; open: boolean; onPress: () => void };

const PAPER_LINE = 20;
// It stands in front of the bills. Behind them its blank edge could not be seen or tapped.
const FindPaper = memo(function FindPaper({ find, width, room }: { find?: PocketFind | null; width: number; /** Set to how far the pocket must go down for this paper. */ room: SharedValue<number> }) {
  // The last text stays while its paper slides back in after the fact is gone.
  const [last, setLast] = useState(find ?? null);
  if (find && find !== last) setLast(find);
  const shown = find ?? last;
  const [textHeight, setTextHeight] = useState(PAPER_LINE);
  // Open: out by its own text. Closed, or no fact yet (null): a blank edge peeks out. A pocket without find has no paper.
  const y = find?.open ? -(textHeight + 16) : -8;
  const top = useSharedValue(y);
  // One line fits in the room of the bills. A taller paper needs its own room, so it never covers what is above.
  const down = find?.open ? Math.max(0, textHeight + 16 - BILLS_ABOVE) : 0;
  useEffect(() => {
    const wait = find?.open ? Motion.paperWait : 0;
    top.set(withDelay(wait, withTiming(y, Motion.paper)));
    room.set(withDelay(wait, withTiming(down, Motion.paper)));
  }, [down, find?.open, room, top, y]);
  // Closed it is only a small tab at the left, so the sign on the front bill stays in sight. The paper has no text then.
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: top.get() }, { scaleX: interpolate(top.get(), [-36, -8], [1, 0.22], Extrapolation.CLAMP) }], transformOrigin: 'left' }));
  if (find === undefined) return null;
  return <Animated.View pointerEvents={find ? 'auto' : 'none'} accessibilityElementsHidden={!find} importantForAccessibility={find ? 'auto' : 'no-hide-descendants'}
    style={[styles.paper, { width: width - 48, height: textHeight + 44 }, slide]}>
    {shown && <Pressable accessibilityRole="button" accessibilityLabel={shown.open ? [shown.title, shown.text].filter(Boolean).join(' ') : 'Note from your pocket'}
      accessibilityState={{ expanded: shown.open }} hitSlop={{ top: shown.open ? 4 : 40 }} onPress={shown.onPress} style={styles.paperButton}>
      <Text onLayout={event => setTextHeight(Math.max(PAPER_LINE, Math.ceil(event.nativeEvent.layout.height)))}
        style={[styles.paperText, !shown.open && styles.blank]}><Text style={styles.paperTitle}>{shown.title}</Text>{shown.text ? ` ${shown.text}` : ''}</Text>
    </Pressable>}
  </Animated.View>;
});

const EYE = 'M2.8 12S6 6.2 12 6.2 21.2 12 21.2 12 18 17.8 12 17.8 2.8 12 2.8 12ZM12 9.4a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2Z';
const EYE_OFF = 'M4 4l16 16M9.6 6.5A9.6 9.6 0 0 1 12 6.2c6 0 9.2 5.8 9.2 5.8a16 16 0 0 1-2.7 3.3M14.6 17.4a9.3 9.3 0 0 1-2.6 .4C6 17.8 2.8 12 2.8 12a16 16 0 0 1 3.9-4.2';

/** The eye in the corner of the face: a button of pearl, brass or blue enamel. Screen readers use this one; a tap anywhere on the pocket does the same. */
export const PocketEye = memo(function PocketEye({ look, top = 25, onPress }: { look: PocketLook; top?: number; onPress: () => void }) {
  const hidden = useMoneyHidden(), [shine, color, mark] = look.snap, pearl = look.style === 'capiz';
  return <Pressable accessibilityRole="button" accessibilityLabel={hidden ? 'Show amounts' : 'Hide amounts'} onPress={onPress} style={[styles.eye, { top }]}>
    <View style={[styles.snap, { backgroundColor: color, boxShadow: pearl ? '0px 1px 3px rgba(0,0,0,0.3)' : '0px 2px 4px rgba(0,0,0,0.45)' }]}>
      <Svg width={36} height={36}>
        <Defs><RadialGradient id="snap" cx="0.35" cy="0.28" r="0.6"><Stop offset="0" stopColor={shine} /><Stop offset="1" stopColor={color} /></RadialGradient></Defs>
        <Circle cx={18} cy={18} r={18} fill="url(#snap)" />
        <Circle cx={18} cy={18} r={pearl ? 17.5 : 16.5} fill="none" stroke={pearl ? '#0D201E' : '#000000'} strokeOpacity={pearl ? 0.12 : 0.14} strokeWidth={pearl ? 1 : 3} />
        <Path d={hidden ? EYE_OFF : EYE} transform="translate(8 8) scale(0.8333)" fill="none" stroke={mark} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  </Pressable>;
});

export type PocketProps = {
  /** From pocketLook(). */
  look: PocketLook;
  /** Room for the pocket, 272 to 552: useResponsive().contentWidth. */
  width: number;
  /** Height of the face with normal text. It grows when the text on it needs more. */
  minHeight?: number;
  /** What is on the face, in one column with a gap of 8. */
  children?: ReactNode;
  /** Tap anywhere on the pocket. A button on the face keeps its own tap. */
  onPress?: () => void;
  /** From useMoneyMoved().playing: its bill plays once. */
  move?: MoneyMove | null;
  /** null: a blank paper waits behind the lip. Leave out for a pocket without one. */
  find?: PocketFind | null;
  /** true: a pocket without bills, and without the room for them. false: they always stand out. Leave out to follow the hide switch. */
  hidden?: boolean;
  ref?: Ref<PocketHandle>;
};

export function Pocket({ look, width, minHeight = POCKET_HEIGHT.overview, children, onPress, move, find, hidden, ref }: PocketProps) {
  const [measured, setHeight] = useState(minHeight), height = Math.max(minHeight, measured);
  const room = useSharedValue(0), switchedOff = useMoneyHidden();
  const lower = useAnimatedStyle(() => ({ marginTop: room.get() }));
  const measure = (event: LayoutChangeEvent) => setHeight(Math.ceil(event.nativeEvent.layout.height));
  // accessible={false}: the eye is the named button. This one only makes the whole pocket easy to hit.
  return <Animated.View style={[{ width }, lower]}>
    <Pressable accessible={false} disabled={!onPress} onPress={onPress} style={({ pressed }) => [!hidden && styles.room, pressed && styles.pressed]}>
      {!hidden && <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
        <Bills width={width} style={look.style} hidden={hidden} />
        <MovingBill width={width} style={look.style} move={move} ref={ref} />
      </View>}
      <View>
        <FindPaper find={find} width={width} room={room} />
        <PocketFace width={width} height={height} look={look} />
        {!look.image && !hidden && <CapizGlow width={width} shape={pocketShape(width, height)} dark={look.dark} hidden={hidden ?? switchedOff} />}
        <View onLayout={measure} style={[styles.content, { minHeight }]}>{children}</View>
      </View>
    </Pressable>
  </Animated.View>;
}

const styles = StyleSheet.create({
  // Starts below the lip, and stays inside the corners of the face.
  shadow: { position: 'absolute', left: 0, right: 0, top: 24, bottom: 0, borderRadius: CORNER },
  face: { position: 'absolute', left: 0, top: -ABOVE },
  content: { paddingTop: 38, paddingHorizontal: 28, paddingBottom: 28, gap: 8 },
  room: { paddingTop: BILLS_ABOVE },
  // Scale only: seeing through a whole pocket would need an extra layer on every press.
  pressed: { transform: [{ scale: 0.985 }] },
  // Turns around the corner of the pocket, as in the drawing, so it leaves in a slight arc.
  moving: { position: 'absolute', top: BILLS_ABOVE + 2, width: 118, height: 52, opacity: 0, transformOrigin: [-112, -2, 0] },
  paper: { position: 'absolute', left: 24, top: 0, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: '#FBF3E0', boxShadow: '0px 1px 3px rgba(0,0,0,0.3)' },
  paperButton: { flex: 1, paddingTop: 8, paddingHorizontal: 16 },
  paperText: { color: '#3A2A1E', fontSize: 14, lineHeight: PAPER_LINE },
  paperTitle: { fontWeight: '600' },
  blank: { opacity: 0 },
  // 48 to touch, 36 to see.
  eye: { position: 'absolute', right: 22, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  snap: { width: 36, height: 36, borderRadius: 18 },
});
