import { PeriodSummary } from '@/components/period-summary';
import type { BulsaColors } from '@/constants/bulsa';
import { useBulsaStyles, useBulsaTheme } from '@/hooks/use-bulsa-theme';
import { FirstUse } from '@/components/first-use';
import { needsIntroduction } from '@/lib/preferences';
import { useRouter } from 'expo-router';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { useResponsive } from '@/hooks/use-responsive';
import { estimateTextWidth, shouldStack } from '@/lib/responsive';
import { BulsaScreen } from '@/components/bulsa-screen';
import { BulsaButton } from '@/components/bulsa-button';
import { SpendingPlanPreview } from '@/components/spending-plan-preview';
import { SavingsPreview } from '@/components/savings-preview';
import { ReadState, useUI } from '@/components/bulsa-form';

import { useLedger } from '@/hooks/use-ledger';
import { monthlyTotals } from '@/lib/ledger';
import { formatCentavos } from '@/lib/money';
import { useCurrentDate } from '@/hooks/use-current-date';

export default function Index() {
  const router = useRouter();
  const today = useCurrentDate();
  const { fontScale, contentWidth } = useResponsive();
  // Stack Add Expense / Add Income when both labels (plus padding and border) cannot sit side by side.
  const actionWidth = estimateTextWidth('Add Expense', 16, fontScale, true) + 20;
  const stackActions = shouldStack({ available: contentWidth, gap: 8, itemWidths: [actionWidth, actionWidth] });
  const ui = useUI();
  const styles = useBulsaStyles(createStyles);
  const { preferences } = useBulsaTheme();
  const { data, balances, loading, error, reload } = useLedger();
  const totals = data ? monthlyTotals(data, today.slice(0, 7)) : null;
  if (data && balances && !loading && !error && needsIntroduction(preferences.onboardingComplete, data)) return <FirstUse wallets={balances.wallets} />;
  return <BulsaScreen>
    <View style={styles.topBar}>
      <Text style={styles.brand}>bulsa</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={() => router.push('/settings')} style={styles.settings}>
        <Text accessible={false} style={styles.settingsText}>⚙</Text><Text style={styles.settingsText}>Settings</Text>
      </Pressable>
    </View>
    {loading || error || !balances || !totals ? <ReadState loading={loading} error={error} retry={() => void reload()} /> : <>
      <View style={{ gap: 4 }}>
        <Text style={ui.title}>{preferences.displayName ? `Hello, ${preferences.displayName}.` : 'Welcome to Bulsa'}</Text>
        <Text style={ui.caption}>A little room for what matters.</Text>
      </View>
      <View style={styles.hero}>
        <Text style={styles.label}>Total Budget</Text>
        {/* One line; large totals shrink (never below 50%) rather than wrap or get cut off. */}
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={styles.total}>{formatCentavos(balances.totalCentavos)}</Text>
        <Text style={styles.label}>Across your included wallets</Text>
      </View>
      <View style={[styles.actions, stackActions && styles.stacked]}>
        {(['expense', 'income'] as const).map(type => (
          <Pressable key={type} accessibilityRole="button" onPress={() => router.push({ pathname: '/entry', params: { type } })}
            style={({ pressed }) => [styles.action, stackActions && styles.stackedAction, type === 'income' && styles.outline, pressed && styles.pressed]}>
            <Text style={[styles.actionText, type === 'income' && styles.outlineText]}>{type === 'expense' ? 'Add Expense' : 'Add Income'}</Text>
          </Pressable>
        ))}
      </View>
      {!balances.wallets.some(wallet => wallet.configured) && <View style={ui.soft}>
        <Text style={ui.heading}>Start With Your Wallets</Text>
        <Text style={ui.body}>Add the money you have before recording transactions. New entries start in Cash.</Text>
        <BulsaButton title="Set Up Wallets" onPress={() => router.push('/wallets')} />
      </View>}
      <PeriodSummary data={data!} />
      <SpendingPlanPreview data={data!} month={today.slice(0, 7)} spent={totals.expenseCentavos} />
      <SavingsPreview />
    </>}
  </BulsaScreen>;
}
const createStyles = (C: BulsaColors) => StyleSheet.create({
  brand: { color: C.accent, fontSize: 20, fontWeight: '600' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  settings: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 6 },
  settingsText: { color: C.accent, fontSize: 16, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 8 },
  stacked: { flexDirection: 'column' },
  action: { flexGrow: 1, flexBasis: 0, minHeight: 48, paddingHorizontal: 8, paddingVertical: 10, justifyContent: 'center', alignItems: 'center', borderColor: C.accent, borderWidth: 1, borderRadius: 16, backgroundColor: C.accent },
  stackedAction: { flexBasis: 'auto' },
  outline: { backgroundColor: C.soft },
  actionText: { fontSize: 16, fontWeight: '600', color: C.onAccent, textAlign: 'center' },
  outlineText: { color: C.accent },
  pressed: { opacity: 0.75 },
  hero: { backgroundColor: C.summary, borderRadius: 20, padding: 20, gap: 8 },
  label: { color: C.summaryMuted, fontSize: 14, lineHeight: 21 },
  total: { color: C.onSummary, fontSize: 36, fontWeight: '700' },
});
