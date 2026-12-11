import type { BulsaColors } from '@/constants/bulsa';
import { useBulsaStyles, useBulsaTheme } from '@/hooks/use-bulsa-theme';

import { StyleSheet, Text, View } from "react-native";
import { formatCentavos } from '../lib/money';
import { IconTile, Icons } from './bulsa-ui';

type SummaryCardProps = { label: string; tone?: 'income' | 'expense'; iconAbove?: boolean } & (
  { amount: number; amountCentavos?: never } | { amountCentavos: number; amount?: never }
);

// Income / Expenses card (redesign): icon tile (income ↓, expense ↑) beside the label and amount.
// iconAbove puts the tile over the text when the card is too narrow for both side by side.
export function SummaryCard({ label, amount, amountCentavos, tone, iconAbove = false }: SummaryCardProps) {
  const styles = useBulsaStyles(createStyles);
  const { colors } = useBulsaTheme();
  const prefix = amountCentavos !== undefined && amountCentavos >= 0 ? tone === 'income' ? '+' : tone === 'expense' ? '-' : '' : '';
  const display = amountCentavos !== undefined ? prefix + formatCentavos(amountCentavos) : `₱${amount.toLocaleString('en-PH')}`;
  return (
    <View style={[styles.card, iconAbove && styles.cardColumn]}>
      {tone && <IconTile icon={tone === 'income' ? Icons.income : Icons.expense} tone={tone === 'income' ? 'income' : 'warning'} />}
      <View style={styles.text}>
        <Text style={styles.label}>{label}</Text>
        {/* Amounts stay on one line: long totals shrink instead of wrapping mid-number. The floor (50%) is low
            enough that even nine-digit totals fit whole, so an amount is never cut off with "…". */}
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[styles.amount, tone && { color: tone === 'income' ? colors.income : colors.warning }]}>{display}</Text>
      </View>
    </View>
  );
}

const createStyles = (LightColors: BulsaColors) => StyleSheet.create({
  card: { flex: 1, minWidth: 0, backgroundColor: LightColors.surface, borderRadius: 20, padding: 16, gap: 12, flexDirection: 'row', alignItems: 'center' },
  cardColumn: { flexDirection: 'column', alignItems: 'flex-start', gap: 8 },
  text: { flex: 1, minWidth: 0, alignSelf: 'stretch', justifyContent: 'center' },
  label: { color: LightColors.muted, fontSize: 14, lineHeight: 21 },
  amount: { color: LightColors.text, fontSize: 20, lineHeight: 28, fontWeight: "700", flexShrink: 1, fontVariant: ['tabular-nums'] },
});
