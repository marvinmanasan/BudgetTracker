import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { useWindow } from '../hooks/use-fit';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming, type WithTimingConfig } from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import type { PocketLook } from '../constants/fabrics';
import { Motion } from '../constants/motion';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { estimateTextWidth } from '../lib/responsive';

// Sewn lines: the progress bar, the marks of the thread, and dashed lines. Everything is still
// until something is sewn while it is on screen; then that one stitch moves, once.

export const BAR_STITCHES = 15;

/** Stitches sewn for a part of a whole. The last one only at 100%, and at least one when there is anything. */
export function sewnStitches(value: number, whole: number, count = BAR_STITCHES): number {
  if (value <= 0) return 0;
  if (value >= whole) return count;
  return Math.max(1, Math.min(count - 1, Math.round(value / whole * count)));
}

/** Plays its children in once, when `sewn` turns true after they appeared. */
export function SewIn({ sewn, fresh = false, from = 'left', wait = Motion.sewWait, timing = Motion.sew, style, children }: {
  sewn: boolean;
  /** Mounted at the moment it was sewn, so it plays right away. */
  fresh?: boolean;
  /** left: drawn along the line. above: a mark that lands on the cloth. */
  from?: 'left' | 'above'; wait?: number; timing?: WithTimingConfig; style?: StyleProp<ViewStyle>; children: ReactNode;
}) {
  const done = useSharedValue(sewn && !fresh ? 1 : 0);
  // Taken back (Undo): gone at once.
  useEffect(() => { done.set(sewn ? withDelay(wait, withTiming(1, timing)) : 0); }, [done, sewn, wait, timing]);
  const look = useAnimatedStyle(() => from === 'left'
    ? { opacity: done.get() > 0 ? 1 : 0, transform: [{ scaleX: done.get() }] }
    : { opacity: Math.min(1, done.get() * 2), transform: [{ scale: 1.6 - 0.6 * done.get() }] });
  return <Animated.View pointerEvents="none" style={[from === 'left' && styles.fromLeft, style, look]}>{children}</Animated.View>;
}

// The stitch that was sewn last, while the screen shows it. Everything before it stays still.
function useNewest(sewn: number) {
  const [state, setState] = useState({ sewn, newest: -1 });
  const next = state.sewn === sewn ? state : { sewn, newest: sewn > state.sewn ? sewn - 1 : -1 };
  if (next !== state) setState(next);
  return next.newest;
}

export type SewnBarProps = {
  /** Percentages with a small mark across the bar and their number under it. */
  marks?: readonly number[];
  value: number; whole: number;
  color: string; trackColor: string;
  /** Used instead of color when value is over the whole. */
  overColor?: string;
  /** What the bar measures, such as "Monthly limit". */
  label: string;
  /** Said instead of the percentage. It must not hold an amount: the bar stays when money is hidden. */
  valueText?: string;
};

/** The smooth bar of Capiz. More is added once, like the newest stitch; less shows at once. */
const PlainBar = memo(function PlainBar({ share, color, trackColor }: { share: number; color: string; trackColor: string }) {
  const shown = useSharedValue(share), last = useRef(share);
  useEffect(() => {
    if (share === last.current) return;
    const more = share > last.current;
    last.current = share;
    shown.set(more ? withDelay(Motion.sewBarWait, withTiming(share, Motion.sewBar)) : share);
  }, [share, shown]);
  // The whole fill slides in from the left, so its end stays round.
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: `${(shown.get() - 1) * 100}%` }] }));
  return <View style={[styles.plain, { backgroundColor: trackColor }]}><Animated.View style={[styles.plainFill, { backgroundColor: color }, slide]} /></View>;
});

/** The part of the smooth bar to fill: always a little when there is anything, and full only at 100%. */
export const plainShare = (value: number, whole: number) => value <= 0 ? 0 : value >= whole ? 1 : Math.max(0.04, Math.min(0.98, value / whole));

/** A progress bar: 15 stitches, or a smooth bar on Capiz. It takes the width it is given. */
export const SewnBar = memo(function SewnBar({ value, whole, color, trackColor, overColor, label, valueText, marks }: SewnBarProps) {
  const sewn = sewnStitches(value, whole);
  const newest = useNewest(sewn);
  const over = value > whole;
  // Rounded down, so it never says 100% early.
  const percent = value <= 0 ? 0 : whole <= 0 ? 100 : Math.floor(value / whole * 100);
  const fill = over && overColor ? overColor : color;
  const { text: markColor, muted, paleTiles } = useBulsaLook().colors;
  const window = useWindow();
  // 80% and 90% sit close together, so on a small phone or with large text each number moves a little aside.
  const aside = marks?.length === 2 ? Math.max(0, Math.ceil((24 * window.fontScale + 6 - (window.width - 64) * (marks[1] - marks[0]) / 100) / 2)) : 0;
  const bar = <View accessible accessibilityRole="progressbar" accessibilityLabel={label}
    accessibilityValue={{ min: 0, max: 100, now: Math.min(100, percent), text: valueText ?? (over ? `${percent}%, over` : value > 0 && percent === 0 ? 'Less than 1%' : `${percent}%`) }}
    style={styles.bar}>
    {paleTiles ? <PlainBar share={plainShare(value, whole)} color={fill} trackColor={trackColor} /> : Array.from({ length: BAR_STITCHES }, (_, at) => {
      const stitch = <View style={[styles.barThread, { backgroundColor: fill }]}><View style={styles.barLight} /></View>;
      return <View key={at} style={[styles.barStitch, at >= sewn || at === newest ? { backgroundColor: trackColor } : { backgroundColor: fill }]}>
        {at === newest ? <SewIn sewn fresh wait={Motion.sewBarWait} timing={Motion.sewBar}>{stitch}</SewIn> : at < sewn && <View style={styles.barLight} />}
      </View>;
    })}
  </View>;
  return marks?.length ? <View accessible={false}>
    {bar}
    {marks.map(mark => <View key={mark} pointerEvents="none" style={[styles.barMark, { left: `${mark}%`, backgroundColor: markColor }]} />)}
    <View importantForAccessibility="no-hide-descendants" style={{ height: 8 + Math.ceil(18 * window.fontScale) }}>
      {marks.map((mark, at) => <Text key={mark} numberOfLines={1} style={[styles.barNumber, { left: `${mark}%`, marginLeft: -40 + (at ? aside : -aside), color: muted }]}>{mark}%</Text>)}
    </View>
  </View> : bar;
});

/** sewn: something was recorded. star: marked as ₱0. loose: a past day with nothing. open: today, nothing yet. blank: a future day or before the first record. */
export type DayMark = 'sewn' | 'star' | 'loose' | 'open' | 'blank';
type Threads = Pick<PocketLook, 'thread' | 'star' | 'muted'>;
const round = { strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;

/** One day of the month grid, to draw inside an Svg around 0,0 in a box of 20. One Svg can hold the whole month. */
export const MonthMark = memo(function MonthMark({ mark, x = 0, y = 0, colors }: { mark: DayMark; x?: number; y?: number; colors: Threads }) {
  // Today without a mark is shown by its box alone.
  if (mark === 'open') return null;
  return <G transform={`translate(${x} ${y})`}>
    {mark === 'blank' ? <Circle cx={0} cy={0} r={1.5} fill={colors.muted} fillOpacity={0.5} />
      : mark === 'loose' ? <Path d="M-8 -6C-2 8 6 8 4 0C2 -7 -6 -2 0 6C3 10 8 9 10 7" stroke={colors.thread} strokeWidth={2.5} strokeOpacity={0.85} {...round} />
      : mark === 'star' ? <><Path d="M0 -8V10M-9 1H9M-6 -5L6 7M6 -5L-6 7" stroke="#000000" strokeOpacity={0.35} strokeWidth={3} {...round} />
        <Path d="M0 -9V9M-9 0H9M-6 -6L6 6M6 -6L-6 6" stroke={colors.star} strokeWidth={3} {...round} /></>
      : <><Path d="M-7 -6L7 8M7 -6L-7 8" stroke="#000000" strokeOpacity={0.35} strokeWidth={3.5} {...round} />
        <Path d="M-7 -7L7 7M7 -7L-7 7" stroke={colors.thread} strokeWidth={3.5} {...round} /></>}
  </G>;
});

/** One month mark on its own: for the legend, or over the grid for a day that is sewn right now. */
export const DaySymbol = memo(function DaySymbol({ mark, colors, size = 32, sewIn = false }: { mark: DayMark; colors: Threads; size?: number; sewIn?: boolean }) {
  const drawing = <Svg width={size} height={size} viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`}><MonthMark mark={mark} colors={colors} /></Svg>;
  return <View pointerEvents="none" accessible={false}>{sewIn ? <SewIn sewn fresh from="above">{drawing}</SewIn> : drawing}</View>;
});

const HOLE = 17; // from the middle of a day to each needle hole
const ROW_Y = 30;

// The long stitch of the week row, around 0,0.
const Stitch = ({ color }: { color: string }) => <>
  <Path d="M-13 1.5H13" stroke="#000000" strokeOpacity={0.38} strokeWidth={6} {...round} />
  <Path d="M-13 0H13" stroke={color} strokeWidth={6} {...round} />
  <Path d="M-11 -1.5H11" stroke="#FFFFFF" strokeOpacity={0.4} strokeWidth={1.5} {...round} />
</>;

/** One day of the week row, around 0,0: two needle holes and what lies between them. */
const WeekMark = memo(function WeekMark({ mark, colors, x, scale }: { mark: DayMark; colors: Threads; x: number; scale: number }) {
  return <G transform={`translate(${x} ${ROW_Y}) scale(${scale})`}>
    <Circle cx={-HOLE} cy={0} r={2.5} fill="#000000" fillOpacity={0.45} />
    <Circle cx={HOLE} cy={0} r={2.5} fill="#000000" fillOpacity={0.45} />
    {mark === 'loose' && <Path d="M-17 0C-12 22 -2 20 0 10C2 2 -8 2 -4 12C0 22 12 20 17 0" stroke={colors.thread} strokeWidth={3} {...round} />}
    {mark === 'open' && <Rect x={-16} y={-4} width={32} height={8} rx={4} fill="none" stroke={colors.muted} strokeWidth={1.5} strokeOpacity={0.8} strokeDasharray={[3, 3]} />}
    {(mark === 'sewn' || mark === 'star') && <Stitch color={mark === 'star' ? colors.star : colors.thread} />}
  </G>;
});

const isSewn = (mark: DayMark) => mark === 'sewn' || mark === 'star';

export type WeekThreadProps = {
  /** Oldest first; the last one is today. */
  days: readonly { label: string; mark: DayMark }[];
  look: Pick<PocketLook, 'thread' | 'star' | 'muted' | 'text'>;
  width: number;
  /** Said for the whole row, such as "Last 7 days: 5 sewn, Saturday loose, today open". */
  accessibilityLabel: string;
};

/** The last seven days as one sewn line. A day that gets its stitch while it is on screen is sewn in; the rest is one still drawing. */
export const WeekThread = memo(function WeekThread({ days, look, width, accessibilityLabel }: WeekThreadProps) {
  const marks = days.map(day => day.mark).join();
  const names = days.map(day => day.label).join();
  const [state, setState] = useState({ marks, names, newest: -1 });
  let next = state;
  if (state.marks !== marks || state.names !== names) {
    const old = state.marks.split(',') as DayMark[];
    // The names differ after midnight: the row moved on, nothing was sewn.
    const newest = state.names === names ? days.findIndex((day, at) => isSewn(day.mark) && !isSewn(old[at])) : -1;
    next = { marks, names, newest };
    setState(next);
  }
  const cell = (width - 34) / days.length;
  const scale = Math.min(1, cell / 44);
  const middle = (at: number) => 17 + cell * (at + 0.5);
  const newest = days[next.newest];
  // Large text: only the first letter, still as large as asked for.
  const { fontScale } = useWindowDimensions();
  const short = Math.max(...days.map(day => estimateTextWidth(day.label, 12, fontScale, true))) > cell + 8;
  return <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel} style={{ width, minHeight: 88 }}>
    <Svg width={width} height={58}>
      {days.map((day, at) => <WeekMark key={at} mark={at === next.newest ? 'blank' : day.mark} colors={look} x={middle(at)} scale={scale} />)}
    </Svg>
    {newest && <View key={next.newest} pointerEvents="none" style={[styles.newest, { left: middle(next.newest) - 16, transform: [{ scale }] }]}>
      <SewIn sewn fresh><Svg width={32} height={12} viewBox="-16 -6 32 12"><Stitch color={newest.mark === 'star' ? look.star : look.thread} /></Svg></SewIn>
    </View>}
    <View style={styles.names}>
      {days.map((day, at) => {
        const today = at === days.length - 1;
        return <Text key={at} accessible={false} numberOfLines={1} adjustsFontSizeToFit
          style={[styles.name, { width: cell + 8, color: today ? look.text : look.muted }, today && styles.today]}>{short ? day.label.slice(0, 1) : day.label}</Text>;
      })}
    </View>
  </View>;
});

/** A dashed line across its parent, or down it. */
export const DashedLine = memo(function DashedLine({ color, dash = 3, gap = 3, thickness = 1.5, opacity = 1, vertical = false }: {
  color: string; dash?: number; gap?: number; thickness?: number; opacity?: number; vertical?: boolean;
}) {
  const middle = thickness / 2;
  return <View pointerEvents="none" accessible={false} style={vertical ? { width: thickness, alignSelf: 'stretch' } : { height: thickness, alignSelf: 'stretch' }}>
    <Svg width="100%" height="100%">
      <Line x1={vertical ? middle : 0} y1={vertical ? 0 : middle} x2={vertical ? middle : '100%'} y2={vertical ? '100%' : middle}
        stroke={color} strokeOpacity={opacity} strokeWidth={thickness} strokeDasharray={[dash, gap]} />
    </Svg>
  </View>;
});

const styles = StyleSheet.create({
  fromLeft: { transformOrigin: 'left' },
  // As high in every look, so the cards are too.
  bar: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 12, alignSelf: 'stretch' },
  plain: { flex: 1, height: 12, borderRadius: 6, overflow: 'hidden' },
  plainFill: { width: '100%', height: 12, borderRadius: 6 },
  // Across the bar, with the numbers centered under it.
  barMark: { position: 'absolute', top: -3, width: 2, height: 18, marginLeft: -1, borderRadius: 1 },
  barNumber: { position: 'absolute', top: 8, width: 80, textAlign: 'center', fontSize: 12, lineHeight: 18, fontWeight: '600' },
  barStitch: { flexGrow: 1, flexBasis: 0, height: 8, borderRadius: 4 },
  barThread: { height: 8, borderRadius: 4 },
  barLight: { position: 'absolute', left: '25%', width: '50%', top: 1.5, height: 1.5, borderRadius: 0.75, backgroundColor: 'rgba(255,255,255,0.28)' },
  newest: { position: 'absolute', top: ROW_Y - 6, width: 32, height: 12 },
  names: { flexDirection: 'row', paddingHorizontal: 17, paddingBottom: 12 },
  // The day names follow the phone's text size, and may use the gap to the next day.
  name: { marginHorizontal: -4, fontSize: 12, lineHeight: 16, fontWeight: '500', textAlign: 'center' },
  today: { fontWeight: '700' },
});
