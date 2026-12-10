import type { BulsaColors } from '@/constants/bulsa';
import { useBulsaStyles, useBulsaTheme } from '@/hooks/use-bulsa-theme';

import { StyleSheet, Text, View } from "react-native";
import { formatCentavos } from '../lib/money';

type SummaryCardProps = { label: string; tone?: 'income' | 'expense' } & (
  { amount: number; amountCentavos?: never } | { amountCentavos: number; amount?: never }
);

export function SummaryCard({ label, amount, amountCentavos, tone }: SummaryCardProps) {
  const styles = useBulsaStyles(createStyles);
  const { colors } = useBulsaTheme();
  const prefix = amountCentavos !== undefined && amountCentavos >= 0 ? tone === 'income' ? '+' : tone === 'expense' ? '-' : '' : '';
  const display = amountCentavos !== undefined ? prefix + formatCentavos(amountCentavos) : `₱${amount.toLocaleString('en-PH')}`;
  return (
    <View style={styles.card}>
      <Text style={styles.label}>{label}</Text>
      {/* Amounts stay on one line: long totals shrink instead of wrapping mid-number. The floor (50%) is low
          enough that even nine-digit totals fit whole, so an amount is never cut off with "…". */}
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[styles.amount, tone && { color: tone === 'income' ? colors.income : colors.warning }]}>{display}</Text>
    </View>
  );
}

const createStyles = (LightColors: BulsaColors) => StyleSheet.create({
  card: { flex: 1, minWidth: 0, backgroundColor: LightColors.surface, borderRadius: 20, padding: 16, gap: 8 },
  label: { color: LightColors.muted, fontSize: 14 },
  amount: { color: LightColors.text, fontSize: 22, fontWeight: "700", flexShrink: 1 },
});
