import { memo, useDeferredValue, useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BackupReminder } from '@/components/backup-reminder';
import { BulsaButton } from '@/components/bulsa-button';
import { ReadState, RefreshError, useUI } from '@/components/bulsa-form';
import { BulsaScreen } from '@/components/bulsa-screen';
import { BulsaSymbol } from '@/components/bulsa-symbol';
import { FirstUse } from '@/components/first-use';
import { OverviewActions } from '@/components/overview-actions';
import { OverviewBills } from '@/components/overview-bills';
import { cardLook } from '@/components/overview-parts';
import { Greeting, OverviewPocket } from '@/components/overview-pocket';
import { OverviewSavings } from '@/components/overview-savings';
import { OverviewThread } from '@/components/overview-thread';
import { PeriodSummary } from '@/components/period-summary';
import { QuickAddSection } from '@/components/quick-add-section';
import { SpendingPlanPreview } from '@/components/spending-plan-preview';
import { UpdateCard } from '@/components/update-card';
import { displayText } from '@/constants/type';
import { useBulsaLook, useBulsaTheme } from '@/hooks/use-bulsa-theme';
import { useCurrentDate } from '@/hooks/use-current-date';
import { useLedger } from '@/hooks/use-ledger';
import { useSafeRouter } from '@/hooks/use-safe-router';
import type { SymbolName } from '@/lib/category-icons';
import { needsIntroduction } from '@/lib/preferences';
import type { Wallet } from '@/types/wallet';
import { withInteractionSound } from '../../services/feedback';

const settingsIcon: SymbolName = { ios: 'gearshape.fill', android: 'settings', web: 'settings' };

// Every part below is memoized and listens only to what it shows: hiding money, a tap on a quick
// add or a counting amount never redraws this screen.
export default function Index() {
  const { preferences } = useBulsaTheme();
  const today = useCurrentDate();
  const { data, balances, loading, error, staleError, reload } = useLedger();
  // After a save the pocket shows the new total first. The parts under it follow right after.
  const records = useDeferredValue(data);
  if (data && balances && !loading && !error && needsIntroduction(preferences.onboardingComplete, data)) return <Introduction wallets={balances.wallets} />;
  const read = !loading && !error && balances && records;
  return <BulsaScreen steadyFrom={1}>
    {/* One part, so everything under the pocket stays in place when a tall note pushes the pocket down. */}
    <View style={styles.top}>
      <TopBar />
      <RefreshError error={staleError} retry={() => void reload()} />
      {read && <>
        <Greeting name={preferences.displayName} />
        <OverviewPocket totalCentavos={balances.totalCentavos} />
      </>}
    </View>
    {!read ? <ReadState loading={loading} error={error} retry={() => void reload()} /> : <>
      <OverviewActions />
      <UpdateCard />
      {!balances.wallets.some(wallet => wallet.configured) && <SetUpWallets />}
      <BackupReminder records={records.transactions.length + records.transfers.length} today={today} />
      <QuickAddSection />
      {/* Each can be turned off in Settings. */}
      {preferences.overviewBills !== false && <OverviewBills />}
      {preferences.overviewThread !== false && <OverviewThread />}
      <PeriodSummary data={records} />
      <SpendingPlanPreview data={records} />
      <OverviewSavings />
    </>}
  </BulsaScreen>;
}

/** First use. Someone new has nothing to catch up on, so the card about the new look stays away. */
function Introduction({ wallets }: { wallets: Wallet[] }) {
  const { preferences: { whatsNewSeen }, save } = useBulsaTheme();
  // Once: a save that fails here is tried again the next time the app opens.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (!whatsNewSeen) void save({ whatsNewSeen: true }); }, []);
  return <FirstUse wallets={wallets} />;
}

const TopBar = memo(function TopBar() {
  // Guarded: a fast double tap opens Settings only once.
  const router = useSafeRouter();
  const { colors: C, preferences } = useBulsaTheme();
  return <View style={styles.topBar}>
    <Text style={[styles.brand, { color: C.accent }, displayText(C, 20, 28), preferences.themeStyle === 'denim' && styles.lower]}>bulsa</Text>
    <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={withInteractionSound(() => router.push('/settings'), 'open')}
      style={({ pressed }) => [styles.settings, pressed && styles.pressed]}>
      <BulsaSymbol filled name={settingsIcon} size={24} tintColor={C.accent} accessible={false} />
    </Pressable>
  </View>;
});

const SetUpWallets = memo(function SetUpWallets() {
  const router = useSafeRouter(), ui = useUI();
  const { colors: C } = useBulsaLook();
  return <View style={[cardLook(C), styles.card]}>
    <Text accessibilityRole="header" style={ui.heading}>Start With Your Wallets</Text>
    <Text style={ui.body}>Add the money you have before recording transactions. New entries start in Cash.</Text>
    <BulsaButton title="Set Up Wallets" onPress={() => router.navigate('/wallets')} />
  </View>;
});

const styles = StyleSheet.create({
  top: { gap: 16 },
  brand: { fontWeight: '700' },
  // The denim font sits higher in its line.
  lower: { top: 2 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  settings: { width: 48, height: 48, marginVertical: -2, marginRight: -12, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.75 },
  card: { padding: 16, gap: 12 },
});
