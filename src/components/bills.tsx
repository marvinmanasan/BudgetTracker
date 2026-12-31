import { memo, useEffect } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Ellipse, G, Path, Rect } from 'react-native-svg';
import { BILL_COLORS } from '../constants/fabrics';
import { Motion } from '../constants/motion';
import { useMoneyHidden } from '../hooks/money-privacy';
import type { ThemeStyle } from '../lib/preferences';

/** Room the bills take above the pocket. */
export const BILLS_ABOVE = 54;
/** Width the approved drawings were made at. A wider pocket keeps the bills this size, in the middle. */
export const DRAWN_WIDTH = 350;
// Places from the left and from the top of the face, turned around their middle. The last one is in front.
export const BILLS = [
  { left: 18, top: -42, width: 176, turn: -4 },
  { left: 136, top: -44, width: 196, turn: 4 },
  { left: 69, top: -32, width: 212, turn: -0.6 },
] as const;
export const BILL_HEIGHT = 120;
/** How far a bill goes down when amounts are hidden: the highest corner ends below the lowest point of the lip. */
export const TUCKED = 62;
const AIR = 8; // beside a turned bill
const DRAWN = BILLS_ABOVE + 16; // the rest of a bill is always behind the pocket

/** A peso sign around 0, 0. Drawn, so it does not wait for a font and is no text. No number and no portrait: this is not a copy of real money. */
export const PESO = 'M-4 8V-8h5a4.5 4.5 0 0 1 0 9h-5M-7.5 -5h15M-7.5 -1.5h15';
const waves = (x: number, y: number) => [13, 19, 25].map(down => `M${x} ${y + down}q9 -5 18 0t18 0`).join('');

const BillArt = memo(function BillArt({ at, style, scale }: { at: number; style: ThemeStyle; scale: number }) {
  const { left: x, top: y, width, turn } = BILLS[at], { face, ink } = BILL_COLORS[style][at];
  const sign = (signX: number, size: number) => <Path d={PESO} transform={`translate(${signX} ${y + (size > 0.6 ? 22 : 17.5)}) scale(${size})`} fill="none" stroke={ink} strokeOpacity={0.8} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />;
  const wide = width + 2 * AIR;
  return <Svg width={wide * scale} height={DRAWN * scale} viewBox={`${x - AIR} ${-BILLS_ABOVE} ${wide} ${DRAWN}`}>
    <G transform={`rotate(${turn} ${x + width / 2} ${y + BILL_HEIGHT / 2})`}>
      <Rect x={x} y={y} width={width} height={BILL_HEIGHT} rx={6} fill={face} stroke={ink} strokeOpacity={0.55} strokeWidth={1} />
      <Rect x={x + 5} y={y + 5} width={width - 10} height={BILL_HEIGHT - 10} rx={3} fill="none" stroke={ink} strokeOpacity={0.42} strokeWidth={1.2} />
      <Path d={(at === 1 ? '' : waves(x + 30, y)) + (at === 0 ? '' : waves(x + width - 66, y))} fill="none" stroke={ink} strokeOpacity={0.32} strokeWidth={1.1} />
      {at !== 1 && sign(x + 17, 0.57)}
      {at !== 0 && sign(x + width - 17, 0.57)}
      {at === 2 && <Ellipse cx={x + width / 2} cy={y + 22} rx={19} ry={13.5} fill="#FFFFFF" fillOpacity={0.42} stroke={ink} strokeOpacity={0.55} strokeWidth={1.2} />}
      {at === 2 && sign(x + width / 2, 0.75)}
    </G>
  </Svg>;
});

function Bill({ at, middle, scale, style, hidden }: { at: number; middle: number; scale: number; style: ThemeStyle; hidden: boolean }) {
  const down = useSharedValue(hidden ? TUCKED : 0);
  useEffect(() => { down.set(withDelay(at * Motion.tuckStagger, withTiming(hidden ? TUCKED : 0, Motion.tuck))); }, [at, down, hidden]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: down.get() }] }));
  return <Animated.View style={[{ position: 'absolute', left: middle + (BILLS[at].left - AIR) * scale, top: BILLS_ABOVE * (1 - scale) }, slide]}>
    <BillArt at={at} style={style} scale={scale} />
  </Animated.View>;
}

/** Three bills behind the lip, fanned out. They stand in the BILLS_ABOVE over the face. */
export const Bills = memo(function Bills({ width, style, hidden: own }: { width: number; style: ThemeStyle; /** Leave out to follow the hide switch. */ hidden?: boolean }) {
  const switchedOff = useMoneyHidden();
  const scale = Math.min(1, width / DRAWN_WIDTH), middle = (width - DRAWN_WIDTH * scale) / 2;
  return BILLS.map((_, at) => <Bill key={at} at={at} middle={middle} scale={scale} style={style} hidden={own ?? switchedOff} />);
});
