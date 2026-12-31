import { memo, useDeferredValue, useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BackupReminder } from '@/components/backup-reminder';
import { BulsaButton } from '@/components/bulsa-button';
import { ReadState, RefreshError, useUI } from '@/components/bulsa-form';
import { BulsaScreen } from '@/components/bulsa-screen';
import { BulsaSymbol } from '@/components/bulsa-symbol';
import { FirstUse } from '@/components/first-use';
import { OverviewActions } from '@/components/overview-actions';
import { BillReminder } from '@/components/overview-bills';
import { cardLook } from '@/components/overview-parts';
import { Greeting } from '@/components/overview-greeting';
import { OverviewPocket } from '@/components/overview-pocket';
import { OverviewThread } from '@/components/overview-thread';
import { OverviewTotals } from '@/components/overview-totals';
import { PocketPicture } from '@/components/pocket-picture';
import { QuickAddSection } from '@/components/quick-add-section';
import { QuickSuggestionCard } from '@/components/quick-suggestion-card';
import { SpendingPlanPreview } from '@/components/spending-plan-preview';
import { UpdateCard } from '@/components/update-card';
import { CARD_PADDING } from '@/constants/shape';
import { useBulsaLook, useBulsaTheme } from '@/hooks/use-bulsa-theme';
import { useCurrentDate } from '@/hooks/use-current-date';
import { useLedger } from '@/hooks/use-ledger';
import { useResponsive } from '@/hooks/use-responsive';
import { useSafeRouter } from '@/hooks/use-safe-router';
import type { SymbolName } from '@/lib/category-icons';
import { needsIntroduction } from '@/lib/preferences';
import type { Wallet } from '@/types/wallet';
import { withInteractionSound } from '../../services/feedback';

const settingsIcon: SymbolName = { ios: 'gearshape', android: 'settings', web: 'settings' };

// Every part below is memoized and listens only to what it shows: hiding money, a tap on a quick
// add or a counting amount never redraws this screen.
export default function Index() {
  const { preferences } = useBulsaTheme();
  const today = useCurrentDate();
  const { data, balances, loading, error, staleError, reload } = useLedger();
  // After a save the pocket shows the new total first. The parts under it follow right after.
  const records = useDeferredValue(data);
  const spentToday = useMemo(() => (data?.transactions ?? []).reduce((sum, row) => row.type === 'expense' && row.date === today ? sum + row.amountCentavos : sum, 0), [data, today]);
  if (data && balances && !loading && !error && needsIntroduction(preferences.onboardingComplete, data)) return <Introduction wallets={balances.wallets} />;
  const read = !loading && !error && balances && records;
  return <BulsaScreen steadyFrom={1}>
    {/* One part, so everything under the pocket stays in place when a tall note pushes the pocket down. */}
    <View style={styles.top}>
      <TopBar name={read ? preferences.displayName : null} />
      <RefreshError error={staleError} retry={() => void reload()} />
      {read && <OverviewPocket totalCentavos={balances.totalCentavos} spentTodayCentavos={spentToday} />}
    </View>
    {!read ? <ReadState loading={loading} error={error} retry={() => void reload()} /> : <>
      <OverviewActions />
      {/* This and Your thread can be turned off in Settings. */}
      {preferences.overviewBills !== false && <BillReminder />}
      <UpdateCard />
      {!balances.wallets.some(wallet => wallet.configured) && <SetUpWallets />}
      <BackupReminder records={records.transactions.length + records.transfers.length} today={today} />
      <QuickAddSection />
      <QuickSuggestionCard transactions={records.transactions} />
      <SpendingPlanPreview data={records} />
      <OverviewTotals data={records} />
      {preferences.overviewThread !== false && <OverviewThread />}
    </>}
  </BulsaScreen>;
}

/** First use. Someone new has nothing to catch up on, so the card about the new look stays away. */
function Introduction({ wallets }: { wallets: Wallet[] }) {
  const { preferences: { newLookSeen }, save } = useBulsaTheme();
  // Once: a save that fails here is tried again the next time the app opens.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (!newLookSeen) void save({ whatsNewSeen: true, newLookSeen: true }); }, []);
  return <FirstUse wallets={wallets}><PocketPicture height={122} /></FirstUse>;
}

/** name: null until the records are read. */
const TopBar = memo(function TopBar({ name }: { name: string | null }) {
  // Guarded: a fast double tap opens Settings only once.
  const router = useSafeRouter(), ui = useUI();
  const { colors: C } = useBulsaLook(), { fontScale } = useResponsive();
  // With large text the greeting needs the whole width, so it goes under the button.
  const under = fontScale > 1.3, greeting = name !== null && <Greeting name={name} />;
  return <View><View style={styles.topBar}>
    <View style={styles.words}>
      <Text style={[styles.brand, { color: C.accent }]}>bulsa</Text>
      {!under && greeting}
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={withInteractionSound(() => router.push('/settings'), 'open')}
      style={({ pressed }) => [ui.round, styles.settings, pressed && styles.pressed]}>
      <BulsaSymbol name={settingsIcon} size={24} tintColor={C.text} accessible={false} />
    </Pressable>
  </View>{under && greeting}</View>;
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
  topBar: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  words: { flex: 1, minWidth: 0 },
  brand: { fontSize: 15, lineHeight: 20, fontWeight: '700' },
  // In the middle of the brand and the greeting, 54 high together.
  settings: { marginTop: 3 },
  pressed: { opacity: 0.75 },
  card: { padding: CARD_PADDING, gap: 12 },
});
