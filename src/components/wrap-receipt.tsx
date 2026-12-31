import { memo, useState, type ComponentRef, type Ref } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { displayText, liftHeading, type DisplayFont } from '../constants/type';
import { HIDDEN_AMOUNT } from '../hooks/money-privacy';
import type { ThemeStyle } from '../lib/preferences';
import type { WrapLine } from '../lib/month-wrap';
import { amountFont, fitAmount } from './money-text';
import { DashedLine } from './stitches';

// The month's receipt. It gets the printed lines and nothing else, so while amounts are hidden there
// is no amount in it that the screen, a screen reader or the shared picture could show.

type Row = { id: string; label: string; amount: string };
type Stat = { id: string; value: string; label: string };
export type ReceiptText = {
  /** big: "12%" or "₱3,540". over: spending was higher than income, in one sentence. */
  kept: { big: string } | { over: string } | null;
  rows: Row[]; stats: Stat[];
};

/** Puts the lines of the wrap in their places on the paper. */
export function receiptText(lines: readonly WrapLine[]): ReceiptText {
  const text: ReceiptText = { kept: null, rows: [], stats: [] };
  // "Food, ₱4,120": the amount is what follows the last comma before a peso sign.
  const split = (value: string) => { const at = value.lastIndexOf(', ₱'); return { name: value.slice(0, at), amount: value.slice(at + 2) }; };
  const stat = (id: string, value: string, one: string, many: string) => text.stats.push({ id, value, label: value === '1' ? one : many });
  for (const { id, label, value } of lines) {
    if (id === 'kept') text.kept = label ? { big: value } : { over: value };
    else if (id === 'category') { const { name, amount } = split(value); text.rows.push({ id, label: `Most went to ${name}`, amount }); }
    else if (id === 'week') { const { name, amount } = split(value); text.rows.push({ id, label: `Cheapest week, ${name.replace(/^([A-Z][a-z]{2})[a-z]+/, '$1').replace('–', ' to ')}`, amount }); }
    else if (id === 'savings') text.rows.push({ id, label: 'Put into savings', amount: value });
    else if (id === 'sewn') stat(id, value.split(' ')[0], 'day recorded', 'days recorded');
    else if (id === 'stars') stat(id, value, 'day in budget', 'days in budget');
    // Only how many: a patch name holds an amount too ("₱10,000 saved").
    else stat(id, String(value.split(', ').length), 'new patch', 'new patches');
  }
  return text;
}

/** tucked: how much of the paper stays in the pocket. It is blank. */
export const RECEIPT = { side: 16, top: 16, bottom: 16, tucked: 40 } as const;
const PAPER = '#FBF4E4', INK = '#33241A', PALE = '#5E4A3B', LINE = '#BFA98A', BRAND = '#8A3C1B';
const TOOTH = 10, TEETH = 7, ABOVE = 3; // the tips stand 3 below the top of the paper

/** Paper with a torn top edge. */
function paperPath(width: number, height: number): string {
  // An odd number of slopes: a tip near both sides.
  const count = Math.max(0, Math.round((width / TOOTH - 1) / 2)) * 2 + 1, step = width / count;
  let path = `M0 ${TEETH + ABOVE}`;
  for (let at = 0; at < count; at++) path += `L${Math.round((at + 0.5) * step * 100) / 100} ${ABOVE + (at % 2 ? TEETH : 0)}`;
  return `${path}L${width} ${TEETH + ABOVE}V${height}H0Z`;
}

export const WrapReceipt = memo(function WrapReceipt({ title, lines, width, style: look, font, backdrop, ref }: {
  /** The month, such as "November 2026". */ title: string; lines: readonly WrapLine[]; width: number; style: ThemeStyle; font?: DisplayFont;
  /** Color behind the paper, only while its picture is taken. */
  backdrop?: string; ref?: Ref<ComponentRef<typeof View>>;
}) {
  const scale = useWindowDimensions().fontScale || 1;
  const [height, setHeight] = useState(0);
  const { kept, rows, stats } = receiptText(lines);
  const paper = width - 2 * RECEIPT.side, room = paper - 48, stack = scale > 1.3;
  const big = kept && 'big' in kept ? kept.big : '';
  // Always whole on one line, also in the picture.
  const bigSize = 44 * scale * fitAmount(big, '', amountFont(look, font), 44 * scale, 0, room);
  const colors = { font };
  return <View ref={ref} collapsable={false} style={[styles.sheet, { width }, !!backdrop && { backgroundColor: backdrop }]}>
    <View onLayout={({ nativeEvent }) => setHeight(Math.ceil(nativeEvent.layout.height))} style={styles.paper}>
      <View style={styles.shadow} />
      {height > 0 && <View style={StyleSheet.absoluteFill}><Svg width={paper} height={height}><Path d={paperPath(paper, height)} fill={PAPER} /></Svg></View>}
      <View style={styles.head}>
        <Text style={styles.brand}>bulsa</Text>
        <Text style={[styles.over, styles.middle, displayText(colors, 22, 28)]}>{title}</Text>
      </View>
      {!!kept && <>
        {'over' in kept ? <Text style={[styles.over, styles.middle, displayText(colors, 20, 28)]}>{kept.over}</Text>
          : <View accessible accessibilityLabel={`You kept ${kept.big} of what came in`}>
            <Text style={[styles.pale, styles.middle]}>You kept</Text>
            <Text allowFontScaling={false} numberOfLines={1} style={[styles.big, styles.middle, displayText(colors, bigSize, 52 * bigSize / 44)]}>{kept.big}</Text>
            <Text style={[styles.pale, styles.middle]}>of what came in</Text>
          </View>}
      </>}
      {!!kept && rows.length > 0 && <DashedLine color={LINE} dash={4} gap={4} thickness={1} />}
      {rows.length > 0 && <View style={styles.rows}>
        {rows.map(row => <View key={row.id} accessible accessibilityLabel={`${row.label}, ${row.amount === HIDDEN_AMOUNT ? 'amount hidden' : row.amount}`} style={stack ? null : styles.row}>
          <Text style={[styles.label, !stack && styles.flex]}>{row.label}</Text>
          <Text style={[styles.label, styles.amount, displayText(colors, 16, 24), font === 'FamiljenGrotesk' && styles.lift]}>{row.amount}</Text>
        </View>)}
      </View>}
      {(!!kept || rows.length > 0) && stats.length > 0 && <DashedLine color={LINE} dash={4} gap={4} thickness={1} />}
      {stats.length > 0 && <View style={[styles.stats, stack && styles.stacked]}>
        {stats.map(stat => <View key={stat.id} accessible accessibilityLabel={`${stat.value} ${stat.label}`}>
          <Text style={[styles.over, displayText(colors, 28, 36), liftHeading(colors)]}>{stat.value}</Text>
          <Text style={styles.small}>{stat.label}</Text>
        </View>)}
      </View>}
    </View>
  </View>;
});

const styles = StyleSheet.create({
  // The margin keeps the paper's shadow in the picture.
  sheet: { paddingHorizontal: RECEIPT.side, paddingTop: RECEIPT.top, paddingBottom: RECEIPT.bottom },
  paper: { paddingTop: 30, paddingHorizontal: 24, paddingBottom: RECEIPT.tucked + 22, gap: 16 },
  shadow: { position: 'absolute', left: 0, right: 0, top: TEETH + ABOVE, bottom: 0, boxShadow: '0px 2px 8px rgba(0,0,0,0.28)' },
  head: { alignItems: 'center', gap: 2 },
  brand: { color: BRAND, fontSize: 15, lineHeight: 20, fontWeight: '700' },
  middle: { textAlign: 'center' },
  pale: { color: PALE, fontSize: 16, lineHeight: 24 },
  big: { color: INK, fontVariant: ['tabular-nums', 'lining-nums'] },
  over: { color: INK },
  rows: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  label: { color: INK, fontSize: 16, lineHeight: 24 },
  amount: { fontVariant: ['tabular-nums', 'lining-nums'] },
  lift: { position: 'relative', top: -1 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 4, rowGap: 8 },
  stacked: { flexDirection: 'column' },
  small: { color: PALE, fontSize: 14, lineHeight: 20 },
});
