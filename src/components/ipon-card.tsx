import { memo, useEffect, useState, type PropsWithChildren } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { displayText } from '../constants/type';
import { useBulsaLook, useBulsaTheme } from '../hooks/use-bulsa-theme';
import { shortPesos } from '../lib/alkansya';
import { IPON_TARGET_CENTAVOS, IPON_WEEKS, iponWeekAmount, type iponCard } from '../lib/ipon';
import { interactionSound } from '../services/feedback';

// The 52-week ipon on a paper card. The paper is the same in light and dark, so are its colors.
const PAPER = '#F5EBD6', INK = '#33241A', FAINT = '#5E4A3B', RING = '#B39A75';
const STAMP = { stitched: '#7A3818', denim: '#22467E' } as const;
const NEXT = { stitched: '#A34C26', denim: '#22467E' } as const;
const WIDTH = 310, HEIGHT = 108;
const PUNCH = { duration: 200, easing: Easing.bezier(0.16, 1, 0.3, 1) }, SHOW = { duration: 80 }, SWAP = { duration: 200 };
const place = (week: number) => ({ x: 11 + 24 * ((week - 1) % 13), y: 12 + 28 * Math.floor((week - 1) / 13) });

const Hole = ({ x, y, fill }: { x: number; y: number; fill: string }) => <G transform={`translate(${x} ${y})`}>
  <Circle cx={0} cy={0} r={9} fill={fill} />
  <Path d="M-7.4 -4.2A8.5 8.5 0 0 1 7.4 -4.2" fill="none" stroke="#000000" strokeOpacity={0.45} strokeWidth={2} strokeLinecap="round" />
</G>;

/** The hole that was punched just now, or that closes after an Undo. */
const MovingHole = memo(function MovingHole({ week, punched, scale, fill }: { week: number; punched: boolean; scale: number; fill: string }) {
  const shown = useSharedValue(punched ? 0 : 1), size = useSharedValue(punched ? 0.3 : 1);
  useEffect(() => { shown.set(withTiming(punched ? 1 : 0, SHOW)); size.set(withTiming(punched ? 1 : 0.3, PUNCH)); }, [punched, shown, size]);
  const punch = useAnimatedStyle(() => ({ opacity: shown.get(), transform: [{ scale: size.get() }] }));
  const { x, y } = place(week), side = 20 * scale;
  return <Animated.View style={[{ position: 'absolute', left: x * scale - side / 2, top: y * scale - side / 2 }, punch]}>
    <Svg width={side} height={side} viewBox="-10 -10 20 20"><Hole x={0} y={0} fill={fill} /></Svg>
  </Animated.View>;
});

/** The stacks make room for the card when it starts. Nothing fades when the screen opens. */
function Swap({ from, to, over = false, children }: PropsWithChildren<{ from: number; to: number; over?: boolean }>) {
  const shown = useSharedValue(from);
  useEffect(() => { shown.set(withTiming(to, SWAP)); }, [shown, to]);
  const fade = useAnimatedStyle(() => ({ opacity: shown.get() }));
  return <Animated.View pointerEvents="none" style={[over && StyleSheet.absoluteFill, fade]}>{children}</Animated.View>;
}

// punched is a string of 52 marks, so the drawing is painted again only when a week changes.
const Holes = memo(function Holes({ punched, next, moving, width, fill, ring }: { punched: string; next: number | null; moving: number; width: number; fill: string; ring: string }) {
  return <Svg width={width} height={width * HEIGHT / WIDTH} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
    {Array.from(punched, (mark, at) => {
      const week = at + 1, { x, y } = place(week);
      return <G key={week}>
        <Circle cx={x} cy={y} r={8.5} fill="none" stroke={RING} strokeWidth={1.5} />
        {mark === '1' && week !== moving ? <Hole x={x} y={y} fill={fill} />
          : week === next && <Circle cx={x} cy={y} r={8.5} fill="#FFFFFF" stroke={ring} strokeWidth={2} strokeDasharray={[3, 2.34]} />}
      </G>;
    })}
  </Svg>;
});

// Thirteen stacks of coins, each one coin taller, for the card that is not started yet.
const Stairs = memo(function Stairs({ width }: { width: number }) {
  return <Svg width={width} height={width * HEIGHT / WIDTH} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
    {Array.from({ length: 13 }, (_, stack) => <G key={stack} transform={`translate(${11 + 24 * stack} 0)`}>
      {Array.from({ length: stack + 1 }, (_, coin) => { const y = 101 - 7.5 * coin; return <G key={coin}>
        <Path d={`M-10 ${y}V${y + 3}A10 3.5 0 0 0 10 ${y + 3}V${y}Z`} fill="#8E6A1E" />
        <Ellipse cx={0} cy={y} rx={10} ry={3.5} fill="#E9C25C" stroke="#A67C22" strokeWidth={0.8} />
      </G>; })}
    </G>)}
  </Svg>;
});

function StampButton({ title, onPress, disabled = false }: { title: string; onPress: () => void; disabled?: boolean }) {
  const { preferences } = useBulsaTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled }} disabled={disabled}
    onPress={() => { interactionSound('tap'); onPress(); }}
    style={({ pressed }) => [styles.button, { backgroundColor: STAMP[preferences.themeStyle] }, pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }]}>
    <Text style={styles.buttonText}>{title}</Text>
  </Pressable>;
}

export type IponCardProps = {
  /** iponCard(goal, contributions), or null while no ipon runs. */
  card: ReturnType<typeof iponCard> | null;
  title: string;
  /** Room for the whole card. */
  width: number;
  error?: string;
  onStart: () => void;
  onPunch: (week: number, amountCentavos: number) => void;
  onBreak: () => void;
  /** Says what the ipon is, for someone who has no goals yet. */
  intro?: boolean;
};

export const IponCard = memo(function IponCard({ card, title, width, error, onStart, onPunch, onBreak, intro = false }: IponCardProps) {
  const { preferences } = useBulsaTheme();
  const { colors: C, dark } = useBulsaLook();
  const inside = Math.min(width - 32, 420);
  const punched = card ? card.weeks.map(week => week.punched ? '1' : '0').join('') : '';
  // Only a week that is punched, or opened again, while the card is on screen moves.
  const [seen, setSeen] = useState({ punched, moving: 0, started: false });
  let now = seen;
  if (seen.punched !== punched) {
    const moving = seen.punched ? Array.from(punched).findIndex((mark, at) => mark !== seen.punched[at]) + 1 : 0;
    now = { punched, moving, started: !seen.punched && !!punched || seen.started };
    setSeen(now);
  }
  // A hole shows what lies behind the card: the dark screen, or a shade of the paper.
  const fill = dark ? C.background : '#B39A78';
  return <View style={[styles.card, { boxShadow: `0px 1px 2px ${C.shadow}, 0px 8px 16px -4px ${C.shadow}` }]}>
    <View style={styles.head}>
      <Text accessibilityRole="header" style={[displayText(C, 20, 24), { color: INK, flexShrink: 1 }]}>{title}</Text>
      <Text style={styles.total}>{card ? `${shortPesos(card.savedCentavos)} saved` : `${shortPesos(IPON_TARGET_CENTAVOS)} in all`}</Text>
    </View>
    {(!card || intro) && <Text style={styles.text}>Save ₱50 in week 1, then ₱50 more each week. A late week waits for you.</Text>}
    <View style={{ gap: 8 }}>
      <View accessible accessibilityRole="image" style={{ alignSelf: 'center' }} accessibilityLabel={!card ? 'Stacks of coins, each taller than the last'
        : `${card.countText}.${card.nextWeek ? ` Week ${card.nextWeek} is next.` : ''}`}>
        {card ? <Swap from={now.started ? 0 : 1} to={1}>
          <Holes punched={punched} next={card.nextWeek} moving={now.moving} width={inside} fill={fill} ring={NEXT[preferences.themeStyle]} />
          {now.moving > 0 && <MovingHole key={now.moving} week={now.moving} punched={punched[now.moving - 1] === '1'} scale={inside / WIDTH} fill={fill} />}
        </Swap> : <Stairs width={inside} />}
        {!!card && now.started && <Swap from={1} to={0} over><Stairs width={inside} /></Swap>}
      </View>
      {(!card || intro) && <View style={styles.ends}>
        <Text style={styles.end}>Week 1, {shortPesos(iponWeekAmount(1))}</Text><Text style={styles.end}>Week {IPON_WEEKS}, {shortPesos(iponWeekAmount(IPON_WEEKS))}</Text>
      </View>}
    </View>
    {card?.state === 'finished' && <Text style={[styles.text, { color: INK, fontWeight: '600' }]}>{card.punchText}. You did it.</Text>}
    {!!error && <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
    {!card ? <StampButton title="Start 52-Week Ipon" onPress={onStart} />
      : card.nextWeek ? <StampButton title={card.punchText} onPress={() => onPunch(card.nextWeek!, card.nextAmountCentavos!)} />
        : <StampButton title="Break It Open" onPress={onBreak} />}
  </View>;
});

const styles = StyleSheet.create({
  card: { padding: 16, gap: 16, borderRadius: 12, backgroundColor: PAPER },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 12 },
  total: { fontSize: 16, lineHeight: 24, fontWeight: '700', color: INK, fontVariant: ['tabular-nums', 'lining-nums'] },
  text: { fontSize: 16, lineHeight: 24, color: FAINT },
  ends: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 },
  end: { fontSize: 14, lineHeight: 20, fontWeight: '600', color: INK, fontVariant: ['tabular-nums', 'lining-nums'] },
  error: { fontSize: 14, lineHeight: 20, color: '#A92F1E' },
  button: { minHeight: 48, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 16, lineHeight: 24, fontWeight: '600', color: '#FFFFFF', textAlign: 'center' },
});
