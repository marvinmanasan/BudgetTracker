import type { BulsaColors } from '@/constants/bulsa';
import { cardShadow } from '../constants/raised';
import { displayText } from '../constants/type';
import { useBulsaLook, useBulsaStyles } from '@/hooks/use-bulsa-theme';

import { StyleSheet, Text, View } from "react-native";
import { formatCentavos } from '../lib/money';
import { IconTile, Icons } from './bulsa-ui';
import { CARD_PADDING, SHAPE } from '@/constants/shape';

type SummaryCardProps = { label: string; tone?: 'income' | 'expense'} & (
  { amount: number; amountCentavos?: never } | { amountCentavos: number; amount?: never }
);

// Income / Expenses card: icon tile (income ↓, expense ↑) and label on top, the amount on its own line
// below, so it keeps the card's full width and both cards show their amounts at the same size.
export function SummaryCard({ label, amount, amountCentavos, tone }: SummaryCardProps) {
  const styles = useBulsaStyles(createStyles);
  const { colors } = useBulsaLook();
  const prefix = amountCentavos !== undefined && amountCentavos > 0 ? tone === 'income' ? '+' : tone === 'expense' ? '−' : '' : '';
  const display = amountCentavos !== undefined ? prefix + formatCentavos(amountCentavos) : `₱${amount.toLocaleString('en-PH')}`;
  return (
    <View style={styles.card}>
      <View style={styles.heading}>
        {tone && <IconTile size={32} icon={tone === 'income' ? Icons.income : Icons.expense} tone={tone === 'income' ? 'income' : 'warning'} />}
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.label}>{label}</Text>
      </View>
      <View>
        {/* Amounts stay on one line: long totals shrink instead of wrapping mid-number. The floor (50%) is low
            enough that even nine-digit totals fit whole, so an amount is never cut off with "…". */}
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[styles.amount, !!tone && amountCentavos !== 0 && { color: tone === 'income' ? colors.income : colors.warning }]}>{display}</Text>
      </View>
    </View>
  );
}

const createStyles = (LightColors: BulsaColors) => StyleSheet.create({
  card: { flex: 1, minWidth: 0, backgroundColor: LightColors.surface, borderRadius: SHAPE.card, padding: CARD_PADDING, gap: 8, boxShadow: cardShadow(LightColors) },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  label: { flexShrink: 1, maxWidth: '100%', color: LightColors.muted, fontSize: 14, lineHeight: 20 },
  amount: { color: LightColors.text, ...displayText(LightColors, 20, 28), flexShrink: 1 },
});
