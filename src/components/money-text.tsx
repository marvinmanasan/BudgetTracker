import { memo, useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, useWindowDimensions, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Motion } from '../constants/motion';
import { HIDDEN_AMOUNT, HIDDEN_LABEL } from '../hooks/money-privacy';
import type { MovedMoney } from '../hooks/money-moved';
import type { ThemeStyle } from '../lib/preferences';
import { formatCentavos } from '../lib/money';

/**
 * An amount font and its measures in em (a share of the font size), so an amount can be sized to
 * one line and its cents can be placed while it counts, without waiting for the phone to measure it.
 */
export type AmountFont = {
  family: string | undefined;
  digit: number; peso: number; comma: number; dot: number; bullet: number; sign: number;
  /** How far the baseline sits below the middle of a line. */
  baseline: number;
};
const MEASURES: Record<ThemeStyle, Omit<AmountFont, 'family'>> = {
  // Familjen Grotesk 700, Bitter 700 and Figtree 600, read from the font files (tabular digits).
  stitched: { digit: 0.5667, peso: 0.6167, comma: 0.25, dot: 0.25, bullet: 0.325, sign: 0.5667, baseline: 0.4 },
  denim: { digit: 0.63, peso: 0.697, comma: 0.244, dot: 0.233, bullet: 0.424, sign: 0.546, baseline: 0.335 },
  capiz: { digit: 0.629, peso: 0.648, comma: 0.245, dot: 0.232, bullet: 0.476, sign: 0.629, baseline: 0.35 },
};
const fonts = new Map<string, AmountFont>();
/** The amount font of a theme. Pass the loaded family name; the same object comes back for the same choice. */
export function amountFont(style: ThemeStyle, family?: string): AmountFont {
  const key = `${style}|${family ?? ''}`;
  let font = fonts.get(key);
  if (!font) { font = { family, ...MEASURES[style] }; fonts.set(key, font); }
  return font;
}

/** Sizes of the big amount on a pocket. */
export const POCKET_AMOUNT = { size: 42, lineHeight: 48, centsSize: 28 } as const;
/** Moves the big amount so the gaps above and below it look equal: the two fonts sit differently in their line. */
export const POCKET_AMOUNT_SHIFT: Record<ThemeStyle, { overview: number; wallets: number }> = {
  stitched: { overview: -4, wallets: -6 },
  denim: { overview: 0, wallets: -2 },
  capiz: { overview: 0, wallets: -2 },
};

const LETTER_SPACING = -0.01; // em

/** formatCentavos in two parts, able to run on the UI thread, with a real minus sign. */
export function moneyParts(centavos: number): { whole: string; cents: string } {
  'worklet';
  const digits = String(Math.abs(Math.round(centavos))).padStart(3, '0');
  let whole = digits.slice(0, -2);
  for (let at = whole.length - 3; at > 0; at -= 3) whole = `${whole.slice(0, at)},${whole.slice(at)}`;
  return { whole: `${centavos <= -0.5 ? '−' : ''}₱${whole}`, cents: `.${digits.slice(-2)}` };
}

/** Width of an amount in em. */
export function amountEm(text: string, font: AmountFont): number {
  'worklet';
  let width = 0;
  for (let at = 0; at < text.length; at++) {
    const char = text[at];
    width += LETTER_SPACING + (char === '₱' ? font.peso : char === ',' ? font.comma : char === '.' ? font.dot
      : char === '•' ? font.bullet : char === '−' || char === '+' || char === '-' ? font.sign : font.digit);
  }
  return width;
}

/** The share of its size an amount may keep to stay on one line. */
export function fitAmount(whole: string, cents: string, font: AmountFont, size: number, centsSize: number, maxWidth?: number): number {
  if (!maxWidth) return 1;
  const width = amountEm(whole, font) * size + amountEm(cents, font) * centsSize;
  // Android rounds every character to whole pixels, so each may be drawn up to half a dp wider.
  const room = Math.max(0, maxWidth - 1 - (whole.length + cents.length) / 2);
  return width <= room ? 1 : room / width;
}

/** The same #RRGGBB color, see-through. Nested text on Android has no opacity of its own. */
export function fade(color: string, opacity: number): string {
  return opacity >= 1 ? color : color + Math.round(opacity * 255).toString(16).padStart(2, '0').toUpperCase();
}

const CountInput = Animated.createAnimatedComponent(TextInput);

// A read-only field, because it is the only text whose content the UI thread can change by itself.
// It is on screen only while an amount counts.
function CountPart({ shown, part, sign, start, style, width, after, drop = 0 }: {
  shown: SharedValue<number>; part: 'whole' | 'cents' | 'all'; sign: string; start: number; style: TextInputProps['style']; width: number;
  /** The part before this one: this one follows its width. */
  after?: { font: AmountFont; size: number }; drop?: number;
}) {
  const textOf = (centavos: number) => {
    'worklet';
    const parts = moneyParts(centavos);
    return part === 'cents' ? parts.cents : sign + (part === 'all' ? parts.whole + parts.cents : parts.whole);
  };
  const props = useAnimatedProps(() => ({ text: textOf(shown.get()) }) as Partial<TextInputProps>);
  const place = useAnimatedStyle(() => ({
    transform: [{ translateX: after ? amountEm(sign + moneyParts(shown.get()).whole, after.font) * after.size : 0 }, { translateY: drop }],
  }));
  return <CountInput animatedProps={props} defaultValue={textOf(start)} editable={false} caretHidden scrollEnabled={false} multiline={false}
    allowFontScaling={false} underlineColorAndroid="transparent" style={[styles.part, { width }, style, place]} />;
}

type Run = { turn: number; from: number; to: number; seen: number; fresh: boolean };

/** Decides what an amount shows: a plain number, or a count that is running. */
function useCount(centavos: number, moved: MovedMoney | undefined, off: boolean) {
  const still = useReducedMotion();
  const playing = moved?.playing ?? null;
  // A move that was already played when this amount appears is never played again.
  const [lastId, setLastId] = useState(playing?.id ?? 0);
  const [run, setRun] = useState<Run | null>(null);
  const shown = useSharedValue(centavos);
  let next = run;
  if (playing && playing.id !== lastId) {
    setLastId(playing.id);
    // A running count goes on from the number on screen; the UI thread knows it.
    next = { turn: (run?.turn ?? 0) + 1, from: playing.before, to: playing.after, seen: centavos, fresh: !run };
  } else if (run && centavos !== run.seen) {
    // The records changed again while it counts: end on what they say now.
    next = { ...run, seen: centavos, ...(centavos !== run.to && { turn: run.turn + 1, to: centavos, fresh: false }) };
  }
  if (off || still) next = null;
  if (next !== run) setRun(next);

  const turn = next?.turn ?? 0, from = next?.from ?? 0, to = next?.to ?? 0, fresh = next?.fresh ?? false;
  useEffect(() => {
    if (!turn) return;
    const done = () => setRun(now => now?.turn === turn ? null : now);
    if (fresh) shown.set(from);
    shown.set(withTiming(to, Motion.count, finished => { 'worklet'; if (finished) scheduleOnRN(done); }));
  }, [turn, from, to, fresh, shown]);
  return { run: next, shown };
}

export type MoneyTextProps = {
  centavos: number | bigint;
  font: AmountFont;
  color: string;
  size?: number;
  lineHeight?: number;
  /** Smaller, lighter cents. Leave out for cents as big as the pesos. */
  centsSize?: number;
  centsOpacity?: number;
  /** Shown before the amount, such as + for income. A negative amount brings its own minus. */
  sign?: '+' | '−';
  /** Room for the amount. A longer one gets smaller instead of being cut. */
  maxWidth?: number;
  /** Moves the text without moving anything around it. */
  shift?: number;
  /** From useMoneyMoved: counts to the new value after a saved record. */
  moved?: MovedMoney;
  /** The hide switch covers balances only, so just the pocket and the wallet rows pass this. */
  hidden?: boolean;
  /** Said before the amount by the screen reader. */
  label?: string;
  /** Leaves out ".00". Any other cents stay. */
  trim?: boolean;
  style?: StyleProp<ViewStyle>;
};

export const MoneyText = memo(function MoneyText({ centavos, font, color, size = 16, lineHeight = 24, centsSize, centsOpacity = 1, sign, maxWidth, shift = 0, moved, hidden = false, label, trim = false, style }: MoneyTextProps) {
  const phoneScale = useWindowDimensions().fontScale || 1;
  const { run, shown } = useCount(typeof centavos === 'bigint' ? 0 : centavos, moved, hidden || typeof centavos === 'bigint');
  // The count ends on the new amount, and the old one stays while the news of a save still waits.
  const value = typeof centavos === 'bigint' ? centavos : run ? run.to : moved?.waiting ?? centavos;
  // A count between two round amounts has no cents on the way either.
  const round = trim && (typeof value === 'bigint' ? value % 100n === 0n : value % 100 === 0) && (!run || run.from % 100 === 0);
  const partsOf = (amount: number | bigint) => {
    if (typeof amount === 'bigint') {
      const text = formatCentavos(amount);
      return { whole: text.slice(0, -3), cents: round ? '' : text.slice(-3) };
    }
    return round ? { ...moneyParts(amount), cents: '' } : moneyParts(amount);
  };
  const parts = hidden ? { whole: HIDDEN_AMOUNT, cents: '' } : partsOf(value);
  const before = hidden ? '' : sign ?? '';

  // The phone's text size is applied here, so the room is shared with it and one line always fits.
  const big = size * phoneScale, small = (centsSize ?? size) * phoneScale;
  const texts = run ? [parts, partsOf(run.from)] : [parts];
  const scale = Math.min(...texts.map(text => fitAmount(before + text.whole, text.cents, font, big, small, maxWidth)));
  // Wide enough for the longest number of the count, with room for the field's own edge.
  const room = Math.ceil(Math.max(...texts.map(text => amountEm(before + text.whole + text.cents, font))) * big * scale) + 8;
  const line = lineHeight * phoneScale * scale;
  const look = (textSize: number, textColor: string) => ({ color: textColor, fontFamily: font.family, fontSize: textSize * scale, lineHeight: line, letterSpacing: LETTER_SPACING * textSize * scale });
  const wholeLook = look(big, color), centsLook = look(small, fade(color, centsOpacity));
  const oneSize = !centsSize && centsOpacity === 1;
  const spoken = hidden ? HIDDEN_LABEL : `${sign === '−' ? '-' : ''}${formatCentavos(value)}`;

  return <View accessible accessibilityRole="text" accessibilityLabel={label ? `${label}, ${spoken}` : spoken}
    style={[{ height: line }, style, shift !== 0 && { transform: [{ translateY: shift }] }]}>
    <Text accessible={false} importantForAccessibility="no" allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit={!maxWidth}
      style={[styles.amount, wholeLook, run !== null && styles.away]}>
      {before}{parts.whole}{oneSize ? parts.cents : <Text style={centsLook}>{parts.cents}</Text>}
    </Text>
    {run && <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <CountPart shown={shown} part={oneSize && !round ? 'all' : 'whole'} sign={before} start={run.from} style={wholeLook} width={room} />
      {!oneSize && !round && <CountPart shown={shown} part="cents" sign={before} start={run.from} style={centsLook} width={room}
        after={{ font, size: big * scale }} drop={(big - small) * scale * font.baseline} />}
    </View>}
  </View>;
});

const styles = StyleSheet.create({
  // The loaded font files are already bold: asking for bold again would make Android draw a fake one.
  amount: { includeFontPadding: false, fontVariant: ['tabular-nums', 'lining-nums'] },
  away: { opacity: 0 },
  part: { position: 'absolute', left: 0, top: 0, margin: 0, padding: 0, borderWidth: 0, backgroundColor: 'transparent', includeFontPadding: false, textAlignVertical: 'center', fontVariant: ['tabular-nums', 'lining-nums'] },
});
