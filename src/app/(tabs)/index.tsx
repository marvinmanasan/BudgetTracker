import { withInteractionSound } from '../../services/feedback';
import { PeriodSummary } from '@/components/period-summary';
import type { BulsaColors } from '@/constants/bulsa';
import { useBulsaStyles, useBulsaTheme } from '@/hooks/use-bulsa-theme';
import { Motion } from '@/constants/motion';
import { BackupReminder } from '@/components/backup-reminder';
import { FirstUse } from '@/components/first-use';
import { needsIntroduction } from '@/lib/preferences';
import { useSafeRouter } from '@/hooks/use-safe-router';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { useResponsive } from '@/hooks/use-responsive';
import { estimateTextWidth, shouldStack } from '@/lib/responsive';
import { BulsaScreen } from '@/components/bulsa-screen';
import { BulsaButton } from '@/components/bulsa-button';
import { BulsaSymbol } from '@/components/bulsa-symbol';
import { Icons, TotalBudgetCard, type SymbolName } from '@/components/bulsa-ui';
import { SpendingPlanPreview } from '@/components/spending-plan-preview';
import { SavingsPreview } from '@/components/savings-preview';
import { ReadState, RefreshError, useUI } from '@/components/bulsa-form';

import { useLedger } from '@/hooks/use-ledger';
import { monthlyTotals } from '@/lib/ledger';
import { useCurrentDate } from '@/hooks/use-current-date';

const settingsIcon: SymbolName = { ios: 'gearshape', android: 'settings', web: 'settings' };

export default function Index() {
  // Guarded: a fast double tap opens Settings or an entry form only once.
  const router = useSafeRouter();
  const today = useCurrentDate();
  const { fontScale, contentWidth } = useResponsive();
  const { colors } = useBulsaTheme();
  // Stack Add Expense / Add Income when both labels (plus icon, padding and border) cannot sit side by side.
  const actionWidth = estimateTextWidth('Add Expense', 16, fontScale, true) + Math.ceil(20 * Math.max(1, fontScale)) + 8 + 20;
  const stackActions = shouldStack({ available: contentWidth, gap: 12, itemWidths: [actionWidth, actionWidth] });
  const ui = useUI();
  const styles = useBulsaStyles(createStyles);
  const { preferences } = useBulsaTheme();
  const { data, balances, loading, error, staleError, reload } = useLedger();
  const totals = data ? monthlyTotals(data, today.slice(0, 7)) : null;
  if (data && balances && !loading && !error && needsIntroduction(preferences.onboardingComplete, data)) return <FirstUse wallets={balances.wallets} />;
  return <BulsaScreen>
    <View style={styles.topBar}>
      <Text style={styles.brand}>bulsa</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={withInteractionSound(() => router.push('/settings'), 'open')}
        style={({ pressed }) => [styles.settings, pressed && styles.pressed]}>
        <BulsaSymbol name={settingsIcon} size={22} tintColor={colors.accent} accessible={false} />
      </Pressable>
    </View>
    <RefreshError error={staleError} retry={() => void reload()} />
    {loading || error || !balances || !totals ? <ReadState loading={loading} error={error} retry={() => void reload()} /> : <>
      <View style={{ gap: 4, marginTop: -12 }}>
        <Text accessibilityRole="header" style={ui.title}>{preferences.displayName ? `Hello, ${preferences.displayName}.` : 'Welcome to Bulsa'}</Text>
        <Text style={ui.caption}>A little room for what matters.</Text>
      </View>
      <View style={{ gap: 12 }}>
        <TotalBudgetCard amountCentavos={balances.totalCentavos} caption="Across your included wallets" />
        <View style={[styles.actions, stackActions && styles.stacked]}>
          {(['expense', 'income'] as const).map(type => (
            <Pressable key={type} accessibilityRole="button" onPress={withInteractionSound(() => router.push({ pathname: '/entry', params: { type } }), 'open')}
              style={({ pressed }) => [styles.action, stackActions && styles.stackedAction, type === 'income' && styles.outline, pressed && styles.pressedAction]}>
              <BulsaSymbol name={type === 'expense' ? Icons.expense : Icons.income} size={20} tintColor={type === 'income' ? colors.accent : colors.onPrimary} accessible={false} />
              <Text style={[styles.actionText, type === 'income' && styles.outlineText]}>{type === 'expense' ? 'Add Expense' : 'Add Income'}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      {!balances.wallets.some(wallet => wallet.configured) && <View style={ui.soft}>
        <Text style={ui.heading}>Start With Your Wallets</Text>
        <Text style={ui.body}>Add the money you have before recording transactions. New entries start in Cash.</Text>
        <BulsaButton title="Set Up Wallets" onPress={() => router.navigate('/wallets')} />
      </View>}
      <BackupReminder records={data!.transactions.length + data!.transfers.length} today={today} />
      <PeriodSummary data={data!} />
      <SpendingPlanPreview data={data!} month={today.slice(0, 7)} spent={totals.expenseCentavos} />
      <SavingsPreview />
    </>}
  </BulsaScreen>;
}
const createStyles = (C: BulsaColors) => StyleSheet.create({
  brand: { color: C.accent, fontSize: 20, lineHeight: 28, fontWeight: '700' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  settings: { minWidth: 48, minHeight: 48, marginRight: -10, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 12 },
  stacked: { flexDirection: 'column' },
  action: { flexGrow: 1, flexBasis: 0, minHeight: 52, paddingHorizontal: 8, paddingVertical: 10, flexDirection: 'row', gap: 8, justifyContent: 'center', alignItems: 'center', borderColor: C.primary, borderWidth: 1, borderRadius: 16, backgroundColor: C.primary },
  stackedAction: { flexBasis: 'auto' },
  outline: { backgroundColor: C.soft, borderColor: C.accent },
  actionText: { flexShrink: 1, fontSize: 16, fontWeight: '600', color: C.onPrimary, textAlign: 'center' },
  outlineText: { color: C.accent },
  pressed: { opacity: 0.75 },
  pressedAction: Motion.pressWide.look,
});
