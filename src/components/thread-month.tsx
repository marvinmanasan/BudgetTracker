import { memo, useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import type { PocketLook } from '../constants/fabrics';
import { longDay } from '../lib/day-names';
import type { DayState, ThreadDay } from '../lib/thread';
import { interactionSound } from '../services/feedback';
import { FabricPanel } from './pocket';
import { DaySymbol, MonthMark } from './stitches';

// A month of the thread. The cloth, the numbers and the marks are still drawings; every day has its
// own clear button on top. Only a day that is sewn while the month is on screen moves, once.

const WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MARK = 32;
const WORDS: Record<DayState, string> = { sewn: 'sewn', star: 'no spending', loose: 'loose', open: 'today, nothing yet', blank: 'blank' };

/** Places of everything in the grid. The rows grow with the phone's text size, so the numbers never run into the marks. */
export function monthLayout(width: number, fontScale: number, offset: number, days: number) {
  const margin = width >= 336 ? 17 : 8, cell = (width - 2 * margin) / 7;
  const text = Math.min(24, 12 * Math.max(1, fontScale)), extra = text - 12;
  const top = 34 + extra * 1.3, row = 52 + extra * 1.3;
  return {
    cell, text, row, weekdayY: 26 + extra,
    height: Math.ceil(top + Math.ceil((offset + days) / 7) * row + 10),
    column: (at: number) => margin + cell * (at + 0.5),
    /** day counts from 0. y is the top of its row. */
    place: (day: number) => ({ x: margin + cell * ((offset + day) % 7 + 0.5), y: top + Math.floor((offset + day) / 7) * row }),
    numberY: 18 + extra, markY: 36 + extra * 1.3,
  };
}
type Layout = ReturnType<typeof monthLayout>;
const box = (layout: Layout) => ({ width: Math.min(38 + (layout.text - 12), layout.cell - 2), height: layout.row - 6 });

type DrawingProps = { marks: string; offset: number; width: number; fontScale: number; look: PocketLook; todayAt: number; moving: number };
const MonthDrawing = memo(function MonthDrawing({ marks, offset, width, fontScale, look, todayAt, moving }: DrawingProps) {
  const states = marks.split(',') as DayState[], layout = monthLayout(width, fontScale, offset, states.length);
  const today = todayAt >= 0 ? layout.place(todayAt) : null, size = box(layout);
  return <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Svg width={width} height={layout.height}>
      {WEEK.map((name, at) => <SvgText key={at} x={layout.column(at)} y={layout.weekdayY} textAnchor="middle" fontSize={layout.text} fontWeight="600" fill={look.muted}>{name}</SvgText>)}
      {today && <Rect x={today.x - size.width / 2} y={today.y + 3} width={size.width} height={size.height} rx={10} fill="#000000" fillOpacity={0.2} stroke={look.thread} strokeWidth={1.5} />}
      {states.map((state, at) => {
        const { x, y } = layout.place(at);
        return <SvgText key={at} x={x} y={y + layout.numberY} textAnchor="middle" fontSize={layout.text} fontWeight={at === todayAt ? '700' : state === 'blank' ? '400' : '500'}
          fill={state === 'blank' ? look.muted : look.text}>{at + 1}</SvgText>;
      })}
      {/* open draws nothing: the moving mark is drawn over it. */}
      {states.map((state, at) => { const { x, y } = layout.place(at); return <MonthMark key={at} mark={at === moving ? 'open' : state} x={x} y={y + layout.markY} colors={look} />; })}
    </Svg>
  </View>;
});

const DayButtons = memo(function DayButtons({ month, marks, offset, width, fontScale, onPick }: Pick<DrawingProps, 'marks' | 'offset' | 'width' | 'fontScale'> & { month: string; onPick: (date: string) => void }) {
  const states = marks.split(',') as DayState[], layout = monthLayout(width, fontScale, offset, states.length);
  const side = Math.max(0, (48 - layout.cell) / 2);
  return states.map((state, at) => {
    const { x, y } = layout.place(at), date = `${month}-${String(at + 1).padStart(2, '0')}`, blank = state === 'blank';
    return <Pressable key={at} accessibilityRole="button" accessibilityLabel={`${longDay(date)}, ${WORDS[state]}`} accessibilityState={{ disabled: blank }} disabled={blank}
      hitSlop={{ left: side, right: side }} onPress={() => { interactionSound('open'); onPick(date); }}
      style={({ pressed }) => ({ position: 'absolute', left: x - layout.cell / 2, top: y, width: layout.cell, height: layout.row, borderRadius: 12, backgroundColor: pressed ? 'rgba(0,0,0,0.25)' : 'transparent' })} />;
  });
});

const isSewn = (state?: string) => state === 'sewn' || state === 'star';
/** The one day that got its stitch since the last look, or -1. A turned page or a restored backup sews nothing. */
export function newestStitch(before: string, after: string): number {
  const old = before.split(','), now = after.split(',');
  const sewn = now.flatMap((state, at) => isSewn(state) && !isSewn(old[at]) ? [at] : []);
  return sewn.length === 1 ? sewn[0] : -1;
}

export const ThreadMonth = memo(function ThreadMonth({ month, days, offset, today, picked, look, width, fontScale, onPick }: {
  month: string; days: ThreadDay[]; offset: number; today: string; picked: string | null; look: PocketLook; width: number; fontScale: number; onPick: (date: string) => void;
}) {
  const marks = days.map(day => day.state).join();
  const [state, setState] = useState({ month, marks, newest: -1 });
  let next = state;
  if (state.month !== month || state.marks !== marks) {
    next = { month, marks, newest: state.month === month ? newestStitch(state.marks, marks) : -1 };
    setState(next);
  }
  const layout = monthLayout(width, fontScale, offset, days.length), size = box(layout);
  const todayAt = days.findIndex(day => day.date === today), pickedAt = days.findIndex(day => day.date === picked);
  const chosen = pickedAt >= 0 ? layout.place(pickedAt) : null, moving = next.newest >= 0 ? layout.place(next.newest) : null;
  const pick = useCallback((date: string) => onPick(date), [onPick]);
  return <View style={{ width, height: layout.height }}>
    <FabricPanel width={width} height={layout.height} radius={20} look={look} />
    {chosen && <View pointerEvents="none" style={{ position: 'absolute', left: chosen.x - size.width / 2, top: chosen.y + 3, ...size, borderRadius: 10, borderWidth: 2.5, borderColor: look.text, backgroundColor: 'rgba(0,0,0,0.32)' }} />}
    <MonthDrawing marks={marks} offset={offset} width={width} fontScale={fontScale} look={look} todayAt={todayAt} moving={next.newest} />
    {moving && <View key={`${month}-${next.newest}`} pointerEvents="none" style={{ position: 'absolute', left: moving.x - MARK / 2, top: moving.y + layout.markY - MARK / 2 }}>
      <DaySymbol mark={days[next.newest].state} colors={look} size={MARK} sewIn />
    </View>}
    <DayButtons month={month} marks={marks} offset={offset} width={width} fontScale={fontScale} onPick={pick} />
  </View>;
});
