import { memo, useEffect, useRef, useState, type ComponentRef, type PropsWithChildren } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { displayText, headingText } from '../constants/type';
import { useBulsaLook, useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { shortPesos } from '../lib/alkansya';
import { iponPreview, type iponCard } from '../lib/ipon';
import { parseAmountToCentavos } from '../lib/money';
import { SOFT_SHADOW } from '../constants/raised';
import { CARD_PADDING, SHAPE } from '../constants/shape';
import { interactionSound } from '../services/feedback';
import type { IponPlan } from '../types/daily';
import { AlkansyaCoins, coinLabel } from './alkansya-coins';

// The 52-week ipon on a paper card. The paper is the same in light and dark, so are its colors.
const PAPER = '#F5EBD6', INK = '#33241A', FAINT = '#5E4A3B', RING = '#B39A75', EDGE = '#8C6E59', DAY = '#E8D8B8';
const STAMP = { stitched: '#7A3818', denim: '#22467E', capiz: '#0A5F57' } as const;
const NEXT = { stitched: '#A34C26', denim: '#22467E', capiz: '#0A5F57' } as const;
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

/** Fades the holes in on a card that was started just now. */
function FadeIn({ from, children }: PropsWithChildren<{ from: number }>) {
  const shown = useSharedValue(from);
  useEffect(() => { shown.set(withTiming(1, SWAP)); }, [shown]);
  const fade = useAnimatedStyle(() => ({ opacity: shown.get() }));
  return <Animated.View pointerEvents="none" style={fade}>{children}</Animated.View>;
}

// marks is a string of 52 marks, so the drawing is painted again only when a week changes.
const Holes = memo(function Holes({ marks, next, moving, width, fill, ring }: { marks: string; next: number | null; moving: number; width: number; fill: string; ring: string }) {
  return <Svg width={width} height={width * HEIGHT / WIDTH} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
    {Array.from(marks, (mark, at) => {
      const week = at + 1, { x, y } = place(week);
      return <G key={week}>
        <Circle cx={x} cy={y} r={8.5} fill="none" stroke={RING} strokeWidth={1.5} />
        {mark === 'x' && <Path d={`M${x - 3.5} ${y}h7`} stroke={FAINT} strokeWidth={2} strokeLinecap="round" />}
        {mark === '1' && week !== moving ? <Hole x={x} y={y} fill={fill} />
          : week === next && <Circle cx={x} cy={y} r={8.5} fill="#FFFFFF" stroke={ring} strokeWidth={2} strokeDasharray={[3, 2.34]} />}
      </G>;
    })}
  </Svg>;
});

function StampButton({ title, onPress, disabled = false }: { title: string; onPress: () => void; disabled?: boolean }) {
  const { preferences } = useBulsaTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled }} disabled={disabled}
    onPress={() => { interactionSound('tap'); onPress(); }}
    style={({ pressed }) => [styles.button, { backgroundColor: STAMP[preferences.themeStyle] }, pressed && styles.pressed]}>
    <Text style={styles.buttonText}>{title}</Text>
  </Pressable>;
}

const PLANS: { plan: IponPlan; title: string; text: string }[] = [
  { plan: 'any', title: 'Any amount', text: 'Save what you can each week' },
  { plan: 'same', title: 'Same each week', text: 'Like ₱20 every week' },
  { plan: 'grows', title: 'Grows each week', text: 'Like ₱5, then ₱10, then ₱15' },
];
const STEPS = [500, 1000, 2000, 5000], COINS = [500, 1000, 2000, 5000, 10000];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** The card before it starts: how to save, and for a set amount, how much. */
function IponStart({ title, error, onStart }: { title: string; error: string; onStart: (plan: IponPlan, stepCentavos: number) => void }) {
  const { preferences } = useBulsaTheme(), { colors: C } = useBulsaLook(), { fontScale } = useResponsive(), stamp = STAMP[preferences.themeStyle];
  const [plan, setPlan] = useState<IponPlan>('any');
  const [step, setStep] = useState<number | null>(500);
  // Focused once it has its place, so the screen scrolls to it and not to the top.
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  const [typed, setTyped] = useState(''), [invalid, setInvalid] = useState('');
  const amount = step ?? parseAmountToCentavos(typed);
  const preview = plan !== 'any' && amount ? iponPreview(plan, amount) : null;
  const tooLarge = !!preview && !Number.isSafeInteger(preview.targetCentavos);
  const pick = (work: () => void) => { interactionSound('tap'); setInvalid(''); work(); };
  function start() {
    if (plan !== 'any' && (!amount || tooLarge)) { setInvalid(tooLarge ? 'Enter a smaller amount.' : 'Enter an amount above zero with up to two decimal places.'); return; }
    onStart(plan, plan === 'any' ? 0 : amount!);
  }
  return <>
    <View style={styles.head}>
      <Text accessibilityRole="header" style={[headingText(C, fontScale), styles.title]}>{title}</Text>
      {!!preview && !tooLarge && <Text style={styles.total}>{shortPesos(preview.targetCentavos)} in all</Text>}
    </View>
    <View accessibilityRole="radiogroup" accessibilityLabel="How to save" style={{ gap: 8 }}>
      {PLANS.map(row => {
        const on = row.plan === plan;
        return <Pressable key={row.plan} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${row.title}. ${row.text}`}
          onPress={() => pick(() => setPlan(row.plan))} style={({ pressed }) => [styles.plan, { borderColor: on ? stamp : EDGE }, pressed && styles.pressed]}>
          <View style={[styles.dot, { borderColor: on ? stamp : EDGE, borderWidth: on ? 6 : 2 }]} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.strong}>{row.title}</Text>
            <Text style={styles.small}>{row.text}</Text>
          </View>
        </Pressable>;
      })}
    </View>
    {plan === 'any' ? <Text style={styles.text}>One save keeps the week. Miss a week and only your streak restarts.</Text> : <>
      <View style={{ gap: 8 }}>
        <Text style={styles.strong}>{plan === 'same' ? 'Save each week' : 'Add each week'}</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel={plan === 'same' ? 'Save each week' : 'Add each week'} style={styles.steps}>
          {[...STEPS, null].map(value => {
            const on = value === step;
            return <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => pick(() => setStep(value))}
              style={({ pressed }) => [styles.step, { borderColor: on ? stamp : EDGE, backgroundColor: on ? stamp : PAPER }, pressed && styles.pressed]}>
              <Text style={[styles.stepText, { color: on ? '#FFFFFF' : stamp }]}>{value ? shortPesos(value) : 'Other'}</Text>
            </Pressable>;
          })}
        </View>
        {step === null && <TextInput accessibilityLabel="Amount in pesos" value={typed} onChangeText={value => { setInvalid(''); setTyped(value); }} ref={field} onLayout={() => field.current?.focus()}
          keyboardType="decimal-pad" maxLength={12} placeholder="Amount in pesos" placeholderTextColor={FAINT} selectionColor={stamp} style={[styles.input, { borderColor: stamp }]} />}
      </View>
      <View style={{ gap: 8 }}>
        {!!preview && !tooLarge && <View style={styles.ends}>
          <Text style={styles.end}>Week 1, {shortPesos(preview.first)}</Text><Text style={styles.end}>Week 52, {shortPesos(preview.last)}</Text>
        </View>}
        <Text style={styles.text}>A late week waits for you.</Text>
      </View>
    </>}
    {!!(invalid || error) && <Text accessibilityLiveRegion="polite" style={styles.error}>{invalid || error}</Text>}
    <StampButton title="Start 52-Week Ipon" onPress={start} />
  </>;
}

/** This week of an ipon without an amount: each day's savings, then the coins. */
function ThisWeek({ weekly, width, onSave, onOther }: { weekly: NonNullable<NonNullable<IponCardProps['card']>['weekly']>; width: number; onSave: (centavos: number) => void; onOther: () => void }) {
  const { preferences } = useBulsaTheme();
  const { fontScale } = useResponsive();
  const saved = weekly.days.map((centavos, day) => centavos ? `${DAYS[day]} ${shortPesos(centavos)}` : '').filter(Boolean).join(' · ');
  return <>
    <View style={{ gap: 6 }}>
      <View style={styles.head}>
        <Text style={styles.strong}>Week {weekly.now} of 52</Text>
        <Text style={styles.strong}>{shortPesos(weekly.weekCentavos)} this week</Text>
      </View>
      {/* Seven columns have no room for large text, so the days with savings become a line. */}
      {fontScale > 1.3 ? !!saved && <Text style={styles.small}>{saved}</Text>
        : <View accessible accessibilityLabel={saved || 'No savings yet this week'} style={{ flexDirection: 'row' }}>
          {DAYS.map((day, at) => <View key={day} style={[styles.day, at === weekly.today && { backgroundColor: DAY }]}>
            <Text style={styles.dayName}>{day}</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={styles.dayAmount}>{weekly.days[at] ? coinLabel(weekly.days[at]) : '–'}</Text>
          </View>)}
        </View>}
    </View>
    <Text accessibilityLiveRegion="polite" style={styles.text}>{weekly.text}</Text>
    <View style={{ gap: 12 }}>
      <AlkansyaCoins coins={COINS} left={0} width={width} row={COINS.length} onDrop={onSave} />
      <Pressable accessibilityRole="button" onPress={() => { interactionSound('tap'); onOther(); }} style={({ pressed }) => [styles.button, styles.other, pressed && styles.pressed]}>
        <Text style={[styles.buttonText, { color: STAMP[preferences.themeStyle] }]}>Other amount</Text>
      </Pressable>
    </View>
  </>;
}

export type IponCardProps = {
  /** iponCard(goal, contributions, today), or null while no ipon runs. */
  card: ReturnType<typeof iponCard> | null;
  title: string;
  /** What the whole card makes, for a plan with a set amount. */
  targetCentavos?: number;
  /** Room for the whole card. */
  width: number;
  error?: string;
  onStart: (plan: IponPlan, stepCentavos: number) => void;
  onPunch: (week: number, amountCentavos: number) => void;
  onSave: (amountCentavos: number) => void;
  onOther: () => void;
  onBreak: () => void;
};

export const IponCard = memo(function IponCard({ card, title, targetCentavos = 0, width, error = '', onStart, onPunch, onSave, onOther, onBreak }: IponCardProps) {
  const { preferences } = useBulsaTheme();
  const { colors: C, dark } = useBulsaLook(), { fontScale } = useResponsive();
  const inside = Math.min(width - 2 * CARD_PADDING, 420);
  const marks = card?.marks ?? '';
  // Only a week that is punched, or opened again, while the card is on screen moves.
  const [seen, setSeen] = useState({ marks, moving: 0, started: false });
  let now = seen;
  if (seen.marks !== marks) {
    const moving = seen.marks && marks ? Array.from(marks).findIndex((mark, at) => (mark === '1') !== (seen.marks[at] === '1')) + 1 : 0;
    now = { marks, moving, started: !seen.marks && !!marks || seen.started };
    setSeen(now);
  }
  // A hole shows what lies behind the card: the dark screen, or a shade of the paper.
  const fill = dark ? C.background : '#B39A78';
  const shadow = [styles.card, { boxShadow: SOFT_SHADOW }];
  if (!card) return <View style={shadow}><IponStart title={title} error={error} onStart={onStart} /></View>;
  const { weekly, state } = card;
  return <View style={shadow}>
    <View style={styles.head}>
      <Text accessibilityRole="header" style={[headingText(C, fontScale), styles.title]}>{title}</Text>
      <Text style={styles.total}>{shortPesos(card.savedCentavos)} saved</Text>
    </View>
    {!!weekly && <View style={{ flexDirection: 'row', gap: 12 }}>
      {([[weekly.streak, weekly.streak === 1 ? 'week in a row' : 'weeks in a row'], [weekly.best, 'best streak']] as const).map(([count, label]) => <View key={label} accessible style={{ flex: 1 }}>
        <Text style={[displayText(C, 27, 32), styles.count]}>{count}</Text><Text style={styles.small}>{label}</Text>
      </View>)}
    </View>}
    <View style={{ gap: 8 }}>
      <View accessible accessibilityRole="image" style={{ alignSelf: 'center' }}
        accessibilityLabel={`${card.countText}.${card.nextWeek && !weekly && !card.waits ? ` Week ${card.nextWeek} is next.` : ''}`}>
        <FadeIn from={now.started ? 0 : 1}>
          <Holes marks={marks} next={card.waits ? null : card.nextWeek} moving={now.moving} width={inside} fill={fill} ring={NEXT[preferences.themeStyle]} />
          {now.moving > 0 && <MovingHole key={now.moving} week={now.moving} punched={marks[now.moving - 1] === '1'} scale={inside / WIDTH} fill={fill} />}
        </FadeIn>
      </View>
      {!weekly && <View style={styles.ends}>
        <Text style={styles.end}>{card.punchedCount} of 52 weeks</Text><Text style={styles.end}>{shortPesos(targetCentavos)} in all</Text>
      </View>}
    </View>
    {state === 'finished' ? <Text style={[styles.text, { color: INK, fontWeight: '600' }]}>{card.punchText}.{card.punchedCount ? ' You did it.' : ''}</Text>
      : weekly ? <ThisWeek weekly={weekly} width={inside} onSave={onSave} onOther={onOther} /> : <Text style={styles.text}>{card.planText}</Text>}
    {!!error && <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
    {state === 'finished' ? <StampButton title="Break It Open" onPress={onBreak} />
      : !weekly && !card.waits && <StampButton title={card.punchText} onPress={() => onPunch(card.nextWeek!, card.nextAmountCentavos!)} />}
  </View>;
});

const styles = StyleSheet.create({
  card: { padding: CARD_PADDING, gap: 16, borderRadius: SHAPE.card, backgroundColor: PAPER },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 12 },
  title: { flexShrink: 1, color: INK },
  strong: { fontSize: 16, lineHeight: 24, fontWeight: '700', color: INK, fontVariant: ['tabular-nums', 'lining-nums'] },
  small: { fontSize: 14, lineHeight: 20, color: FAINT, fontVariant: ['tabular-nums', 'lining-nums'] },
  total: { fontSize: 16, lineHeight: 24, fontWeight: '700', color: INK, fontVariant: ['tabular-nums', 'lining-nums'] },
  text: { fontSize: 16, lineHeight: 24, color: FAINT },
  ends: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 },
  end: { fontSize: 14, lineHeight: 20, fontWeight: '600', color: INK, fontVariant: ['tabular-nums', 'lining-nums'] },
  count: { color: INK, fontVariant: ['tabular-nums', 'lining-nums'] },
  plan: { minHeight: 64, paddingVertical: 8, paddingHorizontal: 12, borderRadius: SHAPE.chip, borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', gap: 12 },
  dot: { width: 20, height: 20, borderRadius: 10 },
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  step: { flexGrow: 1, minWidth: 48, minHeight: 48, paddingHorizontal: 6, borderRadius: SHAPE.pill, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  input: { minHeight: 48, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1.5, backgroundColor: '#FFFFFF', color: INK, fontSize: 16 },
  day: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 6, borderRadius: 8 },
  dayName: { fontSize: 12, lineHeight: 16, color: FAINT },
  dayAmount: { fontSize: 14, lineHeight: 20, fontWeight: '700', color: INK, fontVariant: ['tabular-nums', 'lining-nums'] },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  other: { borderWidth: 1.5, borderColor: EDGE },
  error: { fontSize: 14, lineHeight: 20, color: '#A92F1E' },
  button: { minHeight: 54, paddingVertical: 12, paddingHorizontal: 16, borderRadius: SHAPE.button, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 16, lineHeight: 24, fontWeight: '600', color: '#FFFFFF', textAlign: 'center' },
});
