import { interactionSound, withInteractionSound } from '../../services/feedback';
import type { BulsaColors } from '../../constants/bulsa';
import { useBulsaTheme, useBulsaStyles } from '../../hooks/use-bulsa-theme';
import { useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { BulsaSymbol } from '@/components/bulsa-symbol';
import { BackButton, ReadState, RefreshError, useUI } from '../../components/bulsa-form';
import { BulsaScreen } from '../../components/bulsa-screen';
import { Chip, IconTile, Icons, TotalBudgetCard, walletIdIcon } from '../../components/bulsa-ui';

import { useLedger, useSaveAction } from '../../hooks/use-ledger';
import { useResponsive } from '../../hooks/use-responsive';
import { useSafeRouter } from '../../hooks/use-safe-router';
import { estimateTextWidth } from '../../lib/responsive';
import { formatCentavos } from '../../lib/money';
import { setWalletFlags } from '../../storage/wallets';

export default function Wallets() {
  const router = useSafeRouter();
  const navigation = useNavigation();
  const ui = useUI();
  const { colors: C } = useBulsaTheme();
  const styles = useBulsaStyles(createStyles);
  const { view } = useLocalSearchParams<{ view?: string }>();
  const [about, setAbout] = useState(false);
  const [showHidden, setShowHidden] = useState(view === 'hidden');
  const { balances, error, staleError, loading, reload } = useLedger();
  const { busy, error: restoreError, run } = useSaveAction();
  const { fontScale } = useResponsive();
  // The Restore chip lines up under the wallet name: icon tile width (grows with the font setting) + gap.
  const restoreIndent = Math.ceil(40 * Math.min(1.5, fontScale)) + 12;
  // Room a wallet's icon and longest word need. Set balance stays on the same line when the rest fits it.
  const nameBasis = (name: string) => restoreIndent + 4 + Math.max(...name.split(/\s+/).map(word => estimateTextWidth(word, 16, fontScale, true)));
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
  async function restore(id: string) {
    if (busy) return;
    await run(async () => {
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
  const chevron = <BulsaSymbol name={Icons.chevron} size={20} tintColor={C.muted} accessible={false} />;
  return <BulsaScreen header={showHidden ? <BackButton title="‹ Back to Wallets" onPress={() => setShowHidden(false)} /> : undefined}>
    <View style={styles.titleRow}>
      <Text accessibilityRole="header" style={[ui.title, styles.shrink]}>{showHidden ? 'Hidden Wallets' : 'Wallets'}</Text>
      {!showHidden && <Chip kind="add" label="Add wallet" onPress={() => router.push('/wallets/add')} />}
    </View>
    {ready && <TotalBudgetCard
      amountCentavos={balances.totalCentavos}
      caption={`${includedCount} wallet${includedCount === 1 ? '' : 's'} included${hiddenCount > 0 ? ` (${hiddenCount} hidden)` : ''}`}
      action={!showHidden ? <Chip kind="value" icon={Icons.edit} label="Adjust" accessibilityLabel="Adjust Total Budget" onPress={() => router.push('/edit-total-budget')} /> : undefined}
      accessory={<Pressable accessibilityRole="button" accessibilityLabel="About Your Balances" accessibilityState={{ expanded: about }} onPress={withInteractionSound(() => setAbout(value => !value), 'toggle')} style={({ pressed }) => [styles.infoAction, pressed && styles.pressed]}>
        <BulsaSymbol name={Icons.info} size={20} tintColor={C.onSummary} accessible={false} />
      </Pressable>} />}
    {ready && about && <View style={styles.aboutCard}>
      <Text style={styles.aboutBody}>Total Budget adds up the balances of your included wallets. Spending limits are separate.</Text>
      <Text style={styles.caption}>Bulsa records your money without a bank connection. Transfers move recorded money between wallets; they are not income or spending. Open a wallet to change whether it is included.</Text>
    </View>}
    {!showHidden && <View style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityLabel="Transfer Money Between Wallets" accessibilityHint="Choose where the money comes from and where it goes, then review the transfer." accessibilityState={{ disabled: transferDisabled }} disabled={transferDisabled} onPress={openTransfer} style={({ pressed }) => [styles.row, (pressed || transferDisabled) && styles.pressed]}>
        <IconTile icon={Icons.transfer} />
        {/* Subtitle sits under the title so the longer original wording never squeezes the title. */}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.rowTitle}>Transfer Money</Text>
          <Text style={[styles.rowValue, { textAlign: 'left' }]}>From one wallet to another</Text>
        </View>
        {chevron}
      </Pressable>
    </View>}
    <RefreshError error={staleError} retry={() => void reload()} />
    {loading || error || !balances ? <ReadState loading={loading} error={error} retry={() => void reload()} /> : <>
      {!showHidden && <View style={[styles.titleRow, styles.sectionGap]}>
        <Text accessibilityRole="header" style={[ui.heading, styles.shrink]}>Your Wallets</Text>
        {balances.wallets.filter(w => !w.hidden && w.id !== 'wallet-cash').length > 1 &&
          <Pressable accessibilityRole="button" accessibilityLabel="Arrange Wallets" onPress={withInteractionSound(() => router.push('/arrange-wallets'), 'open')} style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
            <Text style={styles.linkLabel}>Arrange</Text>
          </Pressable>}
      </View>}
      {visibleWallets.length > 0 && <View style={styles.card}>
        {visibleWallets.map((wallet, index) => <Fragment key={wallet.id}>
          {index > 0 && <View style={styles.divider} />}
          <View style={styles.walletRow}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Open ${wallet.name}. ${wallet.configured ? `${formatCentavos(wallet.balanceCentavos)} recorded balance` : 'Starting balance not set'}. ${wallet.included ? 'Included in' : 'Excluded from'} Total Budget${wallet.hidden ? '. Hidden' : ''}`} accessibilityHint="View activity, adjust balance or manage this wallet." onPress={withInteractionSound(() => router.push({ pathname: '/wallets/[id]', params: { id: wallet.id } }), 'open')} style={({ pressed }) => [styles.walletOpen, !wallet.configured && { flexBasis: nameBasis(wallet.name) }, pressed && styles.pressed]}>
              <IconTile icon={walletIdIcon(wallet.id)} />
              <View style={styles.walletText}>
                <Text style={styles.walletName}>{wallet.name}</Text>
                {!wallet.included && <Text style={styles.walletNote}>Not included</Text>}
                {wallet.hidden && <Text style={styles.walletNote}>Hidden from new entries</Text>}
              </View>
              {wallet.configured && <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[styles.walletMoney, wallet.balanceCentavos < 0 && styles.negative]}>{formatCentavos(wallet.balanceCentavos)}</Text>}
              {wallet.configured && chevron}
            </Pressable>
            {!wallet.configured && <View style={styles.setup}>
              <Chip kind="add" label="Set balance" accessibilityLabel={`Set Starting Balance For ${wallet.name}`} onPress={() => router.push({ pathname: '/wallets/[id]', params: { id: wallet.id, setup: 'entry' } })} />
            </View>}
            {showHidden && <View style={[styles.restore, { paddingLeft: restoreIndent }]}>
              <Chip kind="value" icon={Icons.show} label="Restore Wallet" accessibilityLabel={`Restore ${wallet.name}`} disabled={busy} onPress={() => void restore(wallet.id)} />
            </View>}
          </View>
        </Fragment>)}
      </View>}
      {showHidden && !!restoreError && <Text style={ui.error} accessibilityLiveRegion="polite">{restoreError}</Text>}
      {!visibleWallets.length && <Text style={ui.body}>{showHidden ? 'No hidden wallets.' : 'No visible wallets. Add one or restore a hidden wallet.'}</Text>}
      <View style={styles.hiddenControls}>
        {hiddenCount > 0 && <Text style={styles.caption}>{hiddenCount} hidden wallet{hiddenCount === 1 ? '' : 's'} still count{hiddenCount === 1 ? 's' : ''} in Total Budget.</Text>}
        <Pressable accessibilityRole="button" accessibilityLabel={showHidden ? 'Show Visible Wallets' : 'Hidden wallets'} onPress={withInteractionSound(() => setShowHidden(value => !value), 'toggle')} style={({ pressed }) => [styles.link, styles.hiddenLink, pressed && styles.pressed]}>
          <Text style={styles.linkLabel}>{showHidden ? 'Show Visible Wallets' : 'Hidden wallets'}</Text>
          <BulsaSymbol name={Icons.chevron} size={18} tintColor={C.accent} accessible={false} />
        </Pressable>
      </View>
    </>}
  </BulsaScreen>;
}

const createStyles = (C: BulsaColors) => StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  shrink: { flexShrink: 1 },
  sectionGap: { marginTop: 8 },
  pressed: { opacity: 0.7 },
  infoAction: { minWidth: 44, minHeight: 44, margin: -4, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  aboutCard: { backgroundColor: C.surface, borderRadius: 20, padding: 16, gap: 8, borderWidth: 1, borderColor: C.track },
  aboutBody: { color: C.text, fontSize: 16, lineHeight: 24 },
  caption: { color: C.muted, fontSize: 14, lineHeight: 21 },
  card: { backgroundColor: C.surface, borderRadius: 20, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 12, paddingLeft: 16, paddingRight: 14 },
  rowTitle: { flex: 1, minWidth: 0, color: C.text, fontSize: 16, lineHeight: 24, fontWeight: '600' },
  rowValue: { flexShrink: 1, textAlign: 'right', color: C.muted, fontSize: 14, lineHeight: 21 },
  divider: { height: 1, backgroundColor: C.track, marginLeft: 68, marginRight: 16 },
  walletRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, paddingLeft: 16, paddingRight: 14 },
  walletOpen: { flexGrow: 1, flexShrink: 1, flexBasis: 180, minWidth: 0, minHeight: 64, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  walletText: { flex: 1, minWidth: 0 },
  walletName: { color: C.text, fontSize: 16, lineHeight: 24, fontWeight: '600' },
  walletNote: { color: C.muted, fontSize: 13, lineHeight: 18 },
  walletMoney: { flexShrink: 1, maxWidth: '50%', textAlign: 'right', color: C.text, fontSize: 16, lineHeight: 24, fontWeight: '500' },
  negative: { color: C.warning },
  restore: { width: '100%', paddingBottom: 12, flexDirection: 'row' },
  setup: { marginLeft: 'auto', paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 8 },
  link: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4, borderRadius: 12 },
  hiddenLink: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 2 },
  linkLabel: { color: C.accent, fontSize: 16, lineHeight: 24, fontWeight: '600' },
  hiddenControls: { gap: 4 },
});
