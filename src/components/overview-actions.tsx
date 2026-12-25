import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { BulsaColors } from '../constants/bulsa';
import { Motion } from '../constants/motion';
import { useBulsaStyles, useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { useSafeRouter } from '../hooks/use-safe-router';
import { estimateTextWidth, shouldStack } from '../lib/responsive';
import { withInteractionSound } from '../services/feedback';
import { BulsaSymbol } from './bulsa-symbol';
import { Icons } from './bulsa-ui';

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
      return <Pressable key={type} accessibilityRole="button" onPress={withInteractionSound(() => router.push({ pathname: '/entry', params: { type } }), 'open')}
        style={({ pressed }) => [styles.button, stacked && styles.wide, income && styles.income, pressed && Motion.pressWide.look]}>
        <BulsaSymbol name={income ? Icons.income : Icons.expense} size={20} tintColor={income ? C.accent : C.onPrimary} accessible={false} />
        <Text style={[styles.label, income && styles.incomeLabel]}>{income ? 'Add Income' : 'Add Expense'}</Text>
      </Pressable>;
    })}
  </View>;
});

const createStyles = (C: BulsaColors) => StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  column: { flexDirection: 'column' },
  button: {
    flexGrow: 1, flexBasis: 0, minHeight: 52, paddingHorizontal: 8, paddingVertical: 10, flexDirection: 'row', gap: 8, justifyContent: 'center', alignItems: 'center', borderRadius: 16,
    backgroundColor: C.primary, backgroundImage: `linear-gradient(to bottom, ${C.primaryTop}, ${C.primary})`,
    boxShadow: `inset 0px 1px 0px rgba(255,255,255,0.25), inset 0px -3px 0px rgba(0,0,0,0.2), 0px 2px 4px ${C.shadow}`,
  },
  wide: { flexBasis: 'auto' },
  income: { backgroundColor: C.button, backgroundImage: 'none', boxShadow: `0px 0px 0px 1px ${C.ring}, 0px 1px 2px ${C.shadow}` },
  label: { flexShrink: 1, fontSize: 16, lineHeight: 24, fontWeight: '600', color: C.onPrimary, textAlign: 'center' },
  incomeLabel: { color: C.accent },
});
