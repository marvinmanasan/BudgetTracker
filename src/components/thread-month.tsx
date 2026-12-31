import { memo, useEffect, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import type { PocketLook } from '../constants/fabrics';
import { SOFT_SHADOW } from '../constants/raised';
import { SHAPE } from '../constants/shape';
import { longDay } from '../lib/day-names';
import type { DayState, ThreadDay } from '../lib/thread';
import { interactionSound } from '../services/feedback';
import { FabricPanel } from './pocket';
import { DaySymbol, MonthMark } from './stitches';

// A month of the thread. The cloth, the numbers and the marks are still drawings; every day has its
// own clear button on top. Only a day that changes while the month is on screen moves, once.

const WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MARK = 32;
// As approved: a mark shows in 160 ms while it lands on the cloth in 320 ms.
const FADE = { duration: 160, easing: Easing.bezier(0.25, 0.1, 0.25, 1) }, LAND = { duration: 320, easing: Easing.bezier(0.16, 1, 0.3, 1) };
const WORDS: Record<DayState, string> = { sewn: 'recorded', star: 'within budget', loose: 'missed', open: 'today, nothing yet', blank: 'blank' };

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

type DrawingProps = { marks: string; offset: number; width: number; fontScale: number; look: PocketLook; todayAt: number; pickedAt: number; moving: string };
const MonthDrawing = memo(function MonthDrawing({ marks, offset, width, fontScale, look, todayAt, pickedAt, moving }: DrawingProps) {
  const states = marks.split(',') as DayState[], layout = monthLayout(width, fontScale, offset, states.length);
  const today = todayAt >= 0 ? layout.place(todayAt) : null, size = box(layout), moved = moving.split(',');
  return <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Svg width={width} height={layout.height}>
      {WEEK.map((name, at) => <SvgText key={at} x={layout.column(at)} y={layout.weekdayY} textAnchor="middle" fontSize={layout.text} fontWeight="600" fill={look.muted}>{name}</SvgText>)}
      {today && <Rect x={today.x - size.width / 2} y={today.y + 3} width={size.width} height={size.height} rx={10} fill={look.text < '#8' ? look.thread : '#000000'} fillOpacity={look.text < '#8' ? 0.12 : 0.2} stroke={look.thread} strokeWidth={1.5} />}
      {states.map((state, at) => {
        const { x, y } = layout.place(at);
        return <SvgText key={at} x={x} y={y + layout.numberY} textAnchor="middle" fontSize={layout.text} fontWeight={at === todayAt || at === pickedAt ? '700' : state === 'blank' ? '400' : '500'}
          fill={state === 'blank' ? look.muted : look.text}>{at + 1}</SvgText>;
      })}
      {/* open draws nothing: the moving marks are drawn over it. */}
      {states.map((state, at) => { const { x, y } = layout.place(at); return <MonthMark key={at} mark={moved.includes(String(at)) ? 'open' : state} x={x} y={y + layout.markY} colors={look} />; })}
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

type Moved = { at: number; /** What the day showed, oldest first. The last one stays. */ marks: DayState[] };
/** The one day that changed since the last look, or null. A turned page, midnight or a restored backup moves nothing. */
export function changedDay(before: string, after: string): Moved | null {
  const old = before.split(',') as DayState[], now = after.split(',') as DayState[];
  const changed = now.flatMap((state, at) => state === old[at] ? [] : [at]);
  return changed.length === 1 ? { at: changed[0], marks: [old[changed[0]], now[changed[0]]] } : null;
}
/** Adds a change to the days that moved on this page. Taken back, a day keeps the marks it already has. */
export function withChange(moved: readonly Moved[], change: Moved | null): Moved[] {
  if (!change) return [];
  const last = change.marks[1], day = moved.find(({ at }) => at === change.at);
  const marks = [...(day?.marks ?? change.marks).filter(mark => mark !== last), last];
  return [...moved.filter(({ at }) => at !== change.at).slice(-3), { at: change.at, marks }];
}

/** Fades in when on, and out when not. A stitch or a star also lands from above the cloth. */
function Fade({ on, first, lands, wait, children }: { on: boolean; /** Where it stands before it moves. */ first: boolean; lands: boolean; wait: number; children?: ReactNode }) {
  const seen = useSharedValue(first ? 1 : 0), scale = useSharedValue(first || !lands ? 1 : 1.6);
  useEffect(() => {
    seen.set(withDelay(wait, withTiming(on ? 1 : 0, FADE)));
    if (lands) scale.set(withDelay(wait, withTiming(on ? 1 : 1.6, LAND)));
  }, [lands, on, scale, seen, wait]);
  const look = useAnimatedStyle(() => ({ opacity: seen.get(), transform: [{ scale: scale.get() }] }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, look]}>{children}</Animated.View>;
}

const MovedMarks = memo(function MovedMarks({ marks, look, wait }: { marks: string; look: PocketLook; wait: number }) {
  const states = marks.split(',') as DayState[], [before] = useState(states[0]);
  return states.filter(mark => mark !== 'open').map(mark => <Fade key={mark} on={mark === states.at(-1)} first={mark === before} lands={mark === 'sewn' || mark === 'star'} wait={wait}>
    <DaySymbol mark={mark} colors={look} size={MARK} />
  </Fade>);
});

export const ThreadMonth = memo(function ThreadMonth({ month, days, offset, today, picked, look, width, fontScale, wait = 0, onPick }: {
  month: string; days: ThreadDay[]; offset: number; today: string; picked: string | null; look: PocketLook; width: number; fontScale: number;
  /** Time before a mark moves, while the screen itself still slides back in. */ wait?: number; onPick: (date: string) => void;
}) {
  const marks = days.map(day => day.state).join();
  const [state, setState] = useState<{ month: string; marks: string; moved: Moved[] }>({ month, marks, moved: [] });
  let next = state;
  if (state.month !== month || state.marks !== marks) {
    next = { month, marks, moved: state.month === month ? withChange(state.moved, changedDay(state.marks, marks)) : [] };
    setState(next);
  }
  const layout = monthLayout(width, fontScale, offset, days.length), size = box(layout);
  const todayAt = days.findIndex(day => day.date === today), pickedAt = days.findIndex(day => day.date === picked);
  // The box stays where it was while it fades out.
  const [chosen, setChosen] = useState({ month, at: -1 });
  if (pickedAt >= 0 ? pickedAt !== chosen.at || month !== chosen.month : chosen.at >= 0 && month !== chosen.month) setChosen({ month, at: pickedAt });
  const boxAt = chosen.month === month && chosen.at >= 0 ? layout.place(chosen.at) : null;
  return <View style={{ width, height: layout.height, borderRadius: SHAPE.card, boxShadow: SOFT_SHADOW }}>
    <FabricPanel width={width} height={layout.height} radius={SHAPE.card} look={look} />
    {boxAt && <Fade on={pickedAt >= 0} first={false} lands={false} wait={0}>
      <View style={{ position: 'absolute', left: boxAt.x - size.width / 2 - 1.25, top: boxAt.y + 1.75, width: size.width + 2.5, height: size.height + 2.5, borderRadius: 11.25, borderWidth: 2.5, borderColor: look.text, backgroundColor: 'rgba(0,0,0,0.32)' }} />
    </Fade>}
    <MonthDrawing marks={marks} offset={offset} width={width} fontScale={fontScale} look={look} todayAt={todayAt} pickedAt={pickedAt} moving={next.moved.map(({ at }) => at).join()} />
    {next.moved.map(({ at, marks: seen }) => {
      const { x, y } = layout.place(at);
      return <View key={`${month}-${at}`} pointerEvents="none" style={{ position: 'absolute', left: x - MARK / 2, top: y + layout.markY - MARK / 2, width: MARK, height: MARK }}>
        <MovedMarks marks={seen.join()} look={look} wait={wait} />
      </View>;
    })}
    <DayButtons month={month} marks={marks} offset={offset} width={width} fontScale={fontScale} onPick={onPick} />
  </View>;
});
