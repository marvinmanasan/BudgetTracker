import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { BulsaColors } from '../constants/bulsa';
import { buttonShadow, primaryFace, primaryShadow } from '../constants/raised';
import { useBulsaStyles, useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { useSafeRouter } from '../hooks/use-safe-router';
import { estimateTextWidth, shouldStack } from '../lib/responsive';
import { withInteractionSound } from '../services/feedback';
import { BulsaSymbol } from './bulsa-symbol';
import { Icons } from './bulsa-ui';
import { Press } from './overview-parts';

/** Add Expense and Add Income. */
export const OverviewActions = memo(function OverviewActions() {
  const router = useSafeRouter();
  const { colors: C } = useBulsaTheme();
  const styles = useBulsaStyles(createStyles);
  const { fontScale, contentWidth } = useResponsive();
  // One above the other when both labels, with icon and padding, cannot sit side by side.
  const width = estimateTextWidth('Add Expense', 16, fontScale, true) + Math.ceil(20 * Math.max(1, fontScale)) + 8 + 16;
  const stacked = shouldStack({ available: contentWidth, gap: 12, itemWidths: [width, width] });
  return <View style={[styles.row, stacked && styles.column]}>
    {(['expense', 'income'] as const).map(type => {
      const income = type === 'income';
      return <Press key={type} accessibilityRole="button" onPress={withInteractionSound(() => router.push({ pathname: '/entry', params: { type } }), 'open')}
        style={[styles.button, stacked && styles.wide, income && styles.income]}>
        <BulsaSymbol name={income ? Icons.income : Icons.expense} size={20} tintColor={income ? C.accent : C.onPrimary} accessible={false} />
        <Text style={[styles.label, income && styles.incomeLabel]}>{income ? 'Add Income' : 'Add Expense'}</Text>
      </Press>;
    })}
  </View>;
});

const createStyles = (C: BulsaColors) => StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  column: { flexDirection: 'column' },
  button: {
    flexGrow: 1, flexBasis: 0, minHeight: 52, paddingHorizontal: 8, paddingVertical: 10, flexDirection: 'row', gap: 8, justifyContent: 'center', alignItems: 'center', borderRadius: 16,
    backgroundColor: C.primary, backgroundImage: primaryFace(C), boxShadow: primaryShadow(C),
  },
  wide: { flexBasis: 'auto' },
  income: { backgroundColor: C.button, backgroundImage: 'none', boxShadow: buttonShadow(C) },
  label: { flexShrink: 1, fontSize: 16, lineHeight: 24, fontWeight: '600', color: C.onPrimary, textAlign: 'center' },
  incomeLabel: { color: C.accent },
});
