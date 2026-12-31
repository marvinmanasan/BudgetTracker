import { useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { BulsaSymbol } from '@/components/bulsa-symbol';
import { BackButton, ReadState, RefreshError, useUI } from '../../components/bulsa-form';
import { BulsaScreen } from '../../components/bulsa-screen';
import { Chip, IconTile, Icons } from '../../components/bulsa-ui';
import { cardLook, EndLink } from '../../components/overview-parts';
import { TotalPocket } from '../../components/overview-pocket';
import { AdjustButton, WalletRow } from '../../components/wallet-list';
import { useBulsaLook } from '../../hooks/use-bulsa-theme';
import { lowAmountsResource } from '../../hooks/daily-store';
import { useSharedResource } from '../../hooks/shared-data';
import { useLedger, useSaveAction } from '../../hooks/use-ledger';
import { useResponsive } from '../../hooks/use-responsive';
import { useSafeRouter } from '../../hooks/use-safe-router';
import { interactionSound, withInteractionSound } from '../../services/feedback';
import { lowNow } from '../../lib/limit-warnings';
import { setWalletFlags } from '../../storage/wallets';

export default function Wallets() {
  const router = useSafeRouter();
  const navigation = useNavigation();
  const ui = useUI();
  const { colors: C } = useBulsaLook();
  const { fontScale } = useResponsive();
  const { view } = useLocalSearchParams<{ view?: string }>();
  const [about, setAbout] = useState(false);
  const [showHidden, setShowHidden] = useState(view === 'hidden');
  const { balances, error, staleError, loading, reload } = useLedger();
  const { data: lowAmounts } = useSharedResource(lowAmountsResource);
  const { busy, error: restoreError, run } = useSaveAction();
  const canOpenTransfer = useRef(false);
  const [transferReady, setTransferReady] = useState(false);
  const showingHidden = useRef(showHidden);
  useEffect(() => { showingHidden.current = showHidden; }, [showHidden]);
  useFocusEffect(useCallback(() => {
    canOpenTransfer.current = true;
    setTransferReady(true);
    // Phone Back in the Hidden view returns to the visible list, the same as "‹ Back to Wallets".
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!showingHidden.current) return false;
      setShowHidden(false);
      return true;
    });
    return () => {
      // The ref alone blocks a stale press after leaving Wallets. transferReady stays true, so
      // switching tabs does not redraw this whole screen on every blur and focus.
      canOpenTransfer.current = false;
      back.remove();
    };
  }, []));
  // Switching to another tab resets the Hidden view, so coming back shows the normal list. Opening a
  // wallet from the Hidden view (a screen on top, same tab) keeps it, so Back returns to the hidden list.
  useEffect(() => {
    if (view === 'hidden') return;
    return navigation.addListener('state', event => {
      const { routes, index } = event.data.state;
      if (routes[index]?.name !== 'wallets') setShowHidden(false);
    });
  }, [navigation, view]);
  const transferDisabled = !transferReady;
  // Hidden view: one tap brings a wallet back, with the same storage call as wallet details' Restore Wallet.
  function restore(id: string) {
    if (busy) return;
    void run(async () => {
      await setWalletFlags(id, { hidden: false });
      await reload();
    });
  }
  function openTransfer() {
    if (!canOpenTransfer.current) return;
    canOpenTransfer.current = false;
    setTransferReady(false);
    interactionSound('open');
    router.push('/transfer');
  }
  const hiddenCount = balances?.wallets.filter(w => w.hidden && w.included).length ?? 0;
  const includedCount = balances?.wallets.filter(w => w.included).length ?? 0;
  const visibleWallets = balances?.wallets.filter(w => w.hidden === showHidden) ?? [];
  const ready = !loading && !error && !!balances;
  const caption = [styles.caption, { color: C.muted }], card = cardLook(C);
  return <BulsaScreen header={showHidden ? <BackButton title="‹ Back to Wallets" onPress={() => setShowHidden(false)} /> : undefined}>
    <View style={styles.titleRow}>
      <Text accessibilityRole="header" style={[ui.title, styles.shrink]}>{showHidden ? 'Hidden Wallets' : 'Wallets'}</Text>
      {!showHidden && <Chip kind="add" label="Add wallet" onPress={() => router.push('/wallets/add')} />}
    </View>
    {ready && <TotalPocket tall={!showHidden} totalCentavos={balances.totalCentavos}
      caption={`${includedCount} wallet${includedCount === 1 ? '' : 's'} included${hiddenCount > 0 ? ` (${hiddenCount} hidden)` : ''}`}
      beside={<Pressable accessibilityRole="button" accessibilityLabel="About Your Balances" accessibilityState={{ expanded: about }} onPress={withInteractionSound(() => setAbout(value => !value), 'toggle')} style={({ pressed }) => [styles.info, fontScale > 1.3 && styles.infoLarge, pressed && styles.pressed]}>
        <BulsaSymbol name={Icons.info} size={20} tintColor={C.thread} accessible={false} />
      </Pressable>}>
      {!showHidden && <AdjustButton onPress={() => router.push('/edit-total-budget')} />}
    </TotalPocket>}
    {ready && about && <View style={[card, styles.about]}>
      <Text style={ui.body}>Total Budget adds up the balances of your included wallets. Spending limits are separate.</Text>
      <Text style={caption}>Bulsa records your money without a bank connection. Transfers move recorded money between wallets; they are not income or spending. Open a wallet to change whether it is included.</Text>
    </View>}
    {!showHidden && <View style={card}>
      <Pressable accessibilityRole="button" accessibilityLabel="Transfer Money Between Wallets" accessibilityHint="Choose where the money comes from and where it goes, then review the transfer." accessibilityState={{ disabled: transferDisabled }} disabled={transferDisabled} onPress={openTransfer} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <IconTile icon={Icons.transfer} />
        <View style={styles.words}>
          <Text style={[styles.rowTitle, { color: C.text }]}>Transfer Money</Text>
          <Text style={caption}>From one wallet to another</Text>
        </View>
        <BulsaSymbol name={Icons.chevron} size={20} tintColor={C.muted} accessible={false} style={styles.chevron} />
      </Pressable>
    </View>}
    <RefreshError error={staleError} retry={() => void reload()} />
    {loading || error || !balances ? <ReadState loading={loading} error={error} retry={() => void reload()} /> : <>
      {!showHidden && <View style={[styles.titleRow, styles.sectionGap]}>
        <Text accessibilityRole="header" style={[ui.heading, styles.shrink]}>Your Wallets</Text>
        {balances.wallets.filter(w => !w.hidden && w.id !== 'wallet-cash').length > 1 &&
          <EndLink title="Arrange" accessibilityLabel="Arrange Wallets" chevron={false} onPress={() => router.push('/arrange-wallets')} />}
      </View>}
      {visibleWallets.length > 0 && <View style={card}>
        {visibleWallets.map((wallet, index) => <WalletRow key={wallet.id} id={wallet.id} name={wallet.name} balanceCentavos={wallet.balanceCentavos} configured={wallet.configured} included={wallet.included} hidden={wallet.hidden} lowCentavos={lowNow(lowAmounts, wallet)}
          first={index === 0} busy={busy} onRestore={showHidden ? restore : undefined} />)}
      </View>}
      {showHidden && !!restoreError && <Text style={ui.error} accessibilityLiveRegion="polite">{restoreError}</Text>}
      {!visibleWallets.length && <Text style={ui.body}>{showHidden ? 'No hidden wallets.' : 'No visible wallets. Add one or restore a hidden wallet.'}</Text>}
      <View>
        {hiddenCount > 0 && <Text style={caption}>{hiddenCount} hidden wallet{hiddenCount === 1 ? '' : 's'} still count{hiddenCount === 1 ? 's' : ''} in Total Budget.</Text>}
        <Pressable accessibilityRole="button" accessibilityLabel={showHidden ? 'Show Visible Wallets' : 'Hidden wallets'} onPress={withInteractionSound(() => setShowHidden(value => !value), 'toggle')} style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
          <Text style={[styles.linkText, { color: C.accent }]}>{showHidden ? 'Show Visible Wallets' : 'Hidden wallets'}</Text>
          <BulsaSymbol name={Icons.chevron} size={20} tintColor={C.accent} accessible={false} style={styles.chevron} />
        </Pressable>
      </View>
    </>}
  </BulsaScreen>;
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  shrink: { flexShrink: 1 },
  sectionGap: { marginTop: 8 },
  pressed: { opacity: 0.7 },
  info: { width: 48, height: 48, marginVertical: -12, marginLeft: -6, alignItems: 'center', justifyContent: 'center' },
  // The icon grows inside its 48, up to the edge.
  infoLarge: { marginLeft: 0 },
  about: { padding: 16, gap: 8 },
  caption: { fontSize: 14, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 10, paddingHorizontal: 16 },
  words: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  chevron: { marginRight: -7 },
  link: { minHeight: 48, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 2 },
  linkText: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
});
