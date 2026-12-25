import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { Motion } from '../constants/motion';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { monthDay } from '../lib/day-names';
import { shiftLimitDate } from '../lib/spending-limits';

// One envelope for each day. The envelopes are one still drawing. Only the bills behind them move,
// in groups (today, and the other days of a row), so 14 days need three moving parts instead of 14.

const WIDE = 30;
const RISE = 56; // how far a bill stands out of its envelope at most
const PAPER = { face: '#F0E2C4', edge: '#C4AC7B', fold: '#B79F6E', inside: '#CDB78A' };

/** Places of the envelopes: up to nine in one row, more in rows of seven. */
export function sobreLayout(width: number, drawn: number, filled: boolean, fontScale: number) {
  const perRow = drawn <= 9 ? Math.max(drawn, 1) : 7;
  // A few days stay together at the left instead of being spread out.
  const pitch = perRow > 1 ? Math.min(52, (width - WIDE) / (perRow - 1)) : WIDE;
  const top = filled ? RISE : 0, label = 12 * Math.max(1, Math.min(fontScale, 2));
  const rowHeight = top + 44 + label * 1.33 + 8;
  return { perRow, pitch, top, label, rowHeight, rows: Math.ceil(drawn / perRow), height: Math.ceil(Math.ceil(drawn / perRow) * (rowHeight + 16) - 16),
    place: (at: number) => ({ x: at % perRow * pitch, y: Math.floor(at / perRow) * (rowHeight + 16) }) };
}

const Bill = ({ x }: { x: number }) => <G transform={`translate(${x} 0)`}>
  <Rect x={4} y={0} width={22} height={76} rx={2} fill="#C3A5DB" />
  <Rect x={7} y={3} width={16} height={70} rx={1} fill="none" stroke="#6A4691" strokeOpacity={0.55} strokeWidth={1} />
</G>;

/** Bills that rise together. full is 0 to 1. The view cuts them off behind the front of the envelopes. */
function Bills({ places, width, y, full }: { places: number[]; width: number; y: number; full: number }) {
  const down = useSharedValue((1 - full) * RISE);
  useEffect(() => { down.set(withTiming((1 - full) * RISE, Motion.sew)); }, [down, full]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: down.get() }] }));
  return <View style={{ position: 'absolute', left: 0, top: y, width, height: 73, overflow: 'hidden' }}>
    <Animated.View style={slide}><Svg width={width} height={76}>{places.map(x => <Bill key={x} x={x} />)}</Svg></Animated.View>
  </View>;
}

const Envelopes = memo(function Envelopes({ from, drawn, filled, width, fontScale }: { from: string; drawn: number; filled: boolean; width: number; fontScale: number }) {
  const { colors: C } = useBulsaTheme();
  const layout = sobreLayout(width, drawn, filled, fontScale);
  const names = Array.from({ length: drawn }, (_, at) => { const date = shiftLimitDate(from, at); return at && date.endsWith('-01') ? monthDay(date, true) : String(Number(date.slice(8))); });
  // One size for every date, small enough that the longest one stays under its own envelope.
  const size = Math.min(layout.label, (layout.pitch - 3) / (Math.max(...names.map(name => name.length)) * 0.54));
  return <Svg width={width} height={layout.height} style={{ overflow: 'visible' }}>
    {names.map((name, at) => {
      const { x, y } = layout.place(at);
      return <G key={at} transform={`translate(${x} ${y + layout.top})`}>
        {!filled && <Path d="M0.5 0H29.5V14H0.5Z" fill={PAPER.inside} />}
        <Path d="M0 1L15 11L30 1V41Q30 45 26 45H4Q0 45 0 41Z" fill="#000000" fillOpacity={0.18} />
        <Path d="M0 0L15 10L30 0V40Q30 44 26 44H4Q0 44 0 40Z" fill={PAPER.face} stroke={PAPER.edge} strokeWidth={1} />
        <Path d="M1 43L15 26L29 43" fill="none" stroke={PAPER.fold} strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" />
        <SvgText x={15} y={48 + layout.label * 1.33} textAnchor="middle" fontSize={size} fontWeight={at ? '500' : '700'} fill={at ? C.muted : C.text}>{name}</SvgText>
      </G>;
    })}
  </Svg>;
});

/** from: the first day, today. today and others: how full those envelopes are, 0 to 1. */
export function Sobres({ from, drawn, filled, today, others, width, fontScale, label }: {
  from: string; drawn: number; filled: boolean; today: number; others: number; width: number; fontScale: number; label: string;
}) {
  const layout = sobreLayout(width, drawn, filled, fontScale);
  return <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width, height: layout.height }}>
    {filled && <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Bills places={[0]} width={WIDE} y={0} full={today} />
      {Array.from({ length: layout.rows }, (_, row) => {
        const places = Array.from({ length: drawn }, (_, at) => at).filter(at => at > 0 && Math.floor(at / layout.perRow) === row).map(at => layout.place(at).x);
        return places.length > 0 && <Bills key={row} places={places} width={width} y={layout.place(row * layout.perRow).y} full={others} />;
      })}
    </View>}
    <View pointerEvents="none" style={StyleSheet.absoluteFill}><Envelopes from={from} drawn={drawn} filled={filled} width={width} fontScale={fontScale} /></View>
  </View>;
}
