import { StyleSheet, Text, View } from 'react-native';
import type { MovedMoney } from '../hooks/money-moved';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { CARD_PADDING } from '../constants/shape';
import { estimateTextWidth } from '../lib/responsive';
import { Chip, Icons } from './bulsa-ui';
import { RealMoney } from './flow-parts';
import { fitAmount, moneyParts } from './money-text';
import { EndLink, useAmountFont } from './overview-parts';

const SIZE = 32, LINE = 38, CENTS = 20, GAP = 8;

export type LimitAction = { label: string; accessibilityLabel?: string; onPress: () => void; /** A text link with an arrow. Otherwise a small Edit button. */ link?: boolean };

/**
 * What is left of a limit, the words beside it, and a link or button at the end of the same line.
 * Without room the words go under the amount first, and only then the action gets its own line.
 */
export function LimitAmount({ remaining, words, spoken, moved, action }: {
  remaining: number; words: string; /** Said for the amount and its words together. */ spoken?: string; moved?: MovedMoney; action: LimitAction;
}) {
  const { colors: C } = useBulsaLook(), font = useAmountFont();
  const { contentWidth, fontScale } = useResponsive();
  const inside = contentWidth - 2 * CARD_PADDING;
  // The label and its icon grow with the text; the padding around them does not.
  const end = estimateTextWidth(action.label, 16, fontScale, true) + 20 * fontScale + (action.link ? 3 : 40);
  const { whole, cents } = moneyParts(Math.abs(remaining));
  const beside = fitAmount(whole, cents, font, SIZE * fontScale, CENTS * fontScale, inside - end - GAP) === 1;
  const color = remaining < 0 ? C.warning : C.text;
  // The box is as high as the amount's line, and the touch area reaches past it.
  const height = beside ? LINE * fontScale : action.link ? 24 * fontScale : undefined;
  return <View style={beside ? styles.row : styles.stack}>
    <View accessible={!!spoken} accessibilityLabel={spoken} accessibilityLiveRegion={spoken ? 'polite' : undefined} style={[styles.words, beside && styles.shares]}>
      <RealMoney centavos={Math.abs(remaining)} moved={moved} size={SIZE} lineHeight={LINE} centsSize={CENTS} centsOpacity={0.8} color={color} maxWidth={beside ? inside - end - GAP : inside} />
      <Text style={[styles.small, { color: remaining < 0 ? C.warning : C.muted }]}>{words}</Text>
    </View>
    <View style={[styles.end, !beside && styles.last, { height }]}>
      {action.link ? <EndLink title={action.label} accessibilityLabel={action.accessibilityLabel} onPress={action.onPress} />
        : <Chip kind="value" icon={Icons.edit} label={action.label} accessibilityLabel={action.accessibilityLabel} onPress={action.onPress} />}
    </View>
  </View>;
}

/** Steps between the lines of a limit card: period, amount, bar, last line. */
export const LIMIT_CARD = { top: { gap: 4 }, card: { gap: 12 }, use: { gap: 8 } } as const;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: GAP },
  stack: { gap: 4 },
  words: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: GAP },
  shares: { flex: 1, minWidth: 0 },
  end: { justifyContent: 'center' },
  last: { alignSelf: 'flex-end' },
  small: { fontSize: 14, lineHeight: 20 },
});
