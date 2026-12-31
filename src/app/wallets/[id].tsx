import { withInteractionSound } from '../../services/feedback';
import { useBulsaTheme } from '../../hooks/use-bulsa-theme';
import { RealMoney } from '../../components/flow-parts';
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Field, ReadState, useUI } from "../../components/bulsa-form";
import { BulsaButton } from "../../components/bulsa-button";
import { BulsaSwitch } from "../../components/bulsa-switch";
import { BulsaScreen } from "../../components/bulsa-screen";
import { BulsaSymbol } from "../../components/bulsa-symbol";
import { AmountCard, IconTile, Icons, InfoHint, ListRow } from "../../components/bulsa-ui";
import { CenteredPopup } from "../../components/centered-popup";
import { ScreenTop } from "../../components/screen-top";
import { HeaderDeleteButton } from "../../components/header-delete-button";
import { BelowLowAmount, LowBalance } from "../../components/low-balance";
import { showSavedMessage } from "../../components/saved-toast";
import { useLedger, useSaveAction } from "../../hooks/use-ledger";
import { useResponsive } from "../../hooks/use-responsive";
import { useSafeRouter } from "../../hooks/use-safe-router";
import { parseBalance } from "../../lib/form-money";
import { cashWalletId } from "../../lib/wallet-order";
import {
  removeWallet,
  renameWallet,
  setOpening,
  setWalletFlags,
} from "../../storage/wallets";

// Wallet details: name with rename and delete beside it, the balance, the Include switch, the low
// amount, and an icon list of actions.
export default function WalletDetails() {
  const router = useSafeRouter();
  const ui = useUI();
  const { colors: C, save: savePreferences } = useBulsaTheme();
  const { id, setup } = useLocalSearchParams<{ id: string; setup?: string }>();
  const { balances, data, loading, error: readError, reload } = useLedger();
  const { busy, error, run, clearError } = useSaveAction();
  const { contentWidth } = useResponsive();
  const [amount, setAmount] = useState("");
  const [pendingIncluded, setPendingIncluded] = useState<boolean | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const wallet = balances?.wallets.find((w) => w.id === id);
  const used =
    data &&
    (data.changes.some((c) => c.walletId === id) ||
      data.transactions.some((t) => t.walletId === id) ||
      data.transfers.some((t) => t.fromWalletId === id || t.toWalletId === id));

  function startRename() {
    if (!wallet || busy) return;
    clearError();
    setDraftName(wallet.name);
    setEditingName(true);
  }
  function closeRename() {
    setEditingName(false);
    clearError();
  }

  async function saveName() {
    if (!wallet || busy) return;
    const saved = await run(async () => {
      await renameWallet(id, draftName);
    });
    if (saved) {
      setEditingName(false);
      await reload();
    }
  }

  async function opening() {
    const saved = await run(async () => {
      const value = parseBalance(amount);
      if (value === null)
        throw new Error("Enter a starting balance. Zero is allowed.");
      await setOpening(id, value);
      if (setup === 'intro') await savePreferences({ onboardingComplete: true });
      else if (setup !== 'entry') await reload();
    });
    if (saved && (setup === 'intro' || setup === 'entry')) router.back();
  }
  async function flags(value: { included?: boolean; hidden?: boolean }) {
    if (busy) return;
    if (value.included !== undefined) setPendingIncluded(value.included);
    await run(async () => {
      await setWalletFlags(id, value);
      await reload();
    });
    setPendingIncluded(null);
  }
  async function deleteWallet() {
    if (await run(() => removeWallet(id))) {
      showSavedMessage("Wallet deleted.");
      router.back();
    }
  }
  const includeCard = wallet && <View style={[ui.card, { flexDirection: "row", alignItems: "center", gap: 12 }]}>
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text style={{ fontSize: 16, lineHeight: 24, fontWeight: "600", color: C.text }}>Include in Total Budget</Text>
      <Text style={ui.caption}>Changes the total shown. Records stay the same.</Text>
    </View>
    <BulsaSwitch accessibilityLabel="Include in Total Budget"
      disabled={busy} value={pendingIncluded ?? wallet.included} onValueChange={withInteractionSound((included) => void flags({ included }), 'toggle')} />
  </View>;
  if ((setup === 'intro' || setup === 'entry') && wallet && !wallet.configured && !loading && !readError) {
    // Set starting balance: one big amount card, the Include switch, Save pinned at the bottom.
    return <BulsaScreen header={<ScreenTop title={wallet.name} disabled={busy} />} footer={<>
      {!!error && <Text style={ui.error} accessibilityLiveRegion="polite">{error}</Text>}
      <BulsaButton title={busy ? 'Saving…' : 'Save Starting Balance'} disabled={busy} onPress={() => void opening()} />
    </>}>
      <Text style={ui.caption}>Enter what is in this wallet today. It is not counted as income.</Text>
      <AmountCard label="Starting Balance (PHP)" value={amount} onChangeText={setAmount} editable={!busy} keyboardType="numeric" />
      <InfoHint text="If you have ₱500 today, enter 500. You can also start at zero." />
      {includeCard}
    </BulsaScreen>;
  }
  // Same as the other edit screens: a round trash button beside Back, shown only when delete is allowed
  // (a wallet with no history at all, not even a starting balance).
  const canDelete = !!wallet && !!data && !used && !loading && !readError;
  return (
    <BulsaScreen header={<ScreenTop title={wallet?.name ?? "Wallet"} disabled={busy}>
      <View style={{ flexDirection: "row", gap: 8, marginLeft: "auto" }}>
        {/* Cash is the default wallet and cannot be renamed. */}
        {wallet && !loading && !readError && wallet.id !== cashWalletId && <Pressable accessibilityRole="button" accessibilityLabel="Rename Wallet" accessibilityState={{ disabled: busy }} disabled={busy} onPress={withInteractionSound(startRename, 'open')}
          style={({ pressed }) => [ui.round, { opacity: busy ? 0.45 : pressed ? 0.75 : 1 }]}>
          <BulsaSymbol name={Icons.edit} size={24} tintColor={C.text} accessible={false} />
        </Pressable>}
        {canDelete && <HeaderDeleteButton accessibilityLabel="Delete Wallet" accessibilityHint="Opens a confirmation" disabled={busy} onPress={() => setConfirmingDelete(true)} />}
      </View>
    </ScreenTop>}>
      {loading || readError ? (
        <ReadState loading={loading} error={readError} retry={() => void reload()} />
      ) : !wallet ? (
        <Text style={ui.body}>Wallet not found.</Text>
      ) : (
        <>
          <View style={[ui.card, { gap: 4 }]}>
            <Text style={[ui.caption, { fontSize: 15 }]}>Recorded Balance</Text>
            <View style={{ gap: 8 }}>
              {wallet.configured ? <RealMoney centavos={wallet.balanceCentavos} size={40} lineHeight={48} centsSize={24} centsOpacity={0.8} color={wallet.balanceCentavos < 0 ? C.warning : C.text} maxWidth={contentWidth - 36} />
                : <Text style={ui.amount}>Not Set</Text>}
              {wallet.balanceCentavos < 0 && <Text style={ui.error}>Balance is negative. Check past entries.</Text>}
              <BelowLowAmount wallet={wallet} />
            </View>
          </View>
          {includeCard}

          {!wallet.configured && <>
            <AmountCard label="Starting Balance" value={amount} onChangeText={setAmount} editable={!busy} keyboardType="numeric" />
            <InfoHint text="Your money before any records. Not income." />
            <BulsaButton title={busy ? "Saving…" : "Save Starting Balance"} disabled={busy} onPress={() => void opening()} />
          </>}

          {wallet.configured && <LowBalance walletId={wallet.id} />}

          <View style={{ gap: 10 }}>
          <Text accessibilityRole="header" style={ui.heading}>This wallet</Text>
          <View style={[ui.card, { paddingVertical: 4, gap: 0 }]}>
            {wallet.configured && <ListRow icon={Icons.scale} title="Adjust Balance" subtitle="Match your real money" disabled={busy}
              onPress={() => router.push({ pathname: "/adjust-balance", params: { wallet: id } })} />}
            {wallet.configured && <ListRow icon={{ ...Icons.swap, hue: "blue" }} title="Transfer Money" subtitle="From one wallet to another" disabled={busy}
              onPress={() => router.push("/transfer")} />}
            <ListRow icon={Icons.list} title="View Wallet Activity" subtitle="Every record for this wallet" disabled={busy}
              onPress={() => router.push({ pathname: "/wallet-activity", params: { wallet: id } })} />
            <ListRow last icon={wallet.hidden ? Icons.show : Icons.hide} title={wallet.hidden ? "Restore Wallet" : "Hide Wallet"} disabled={busy}
              subtitle={wallet.hidden ? "Show it in wallet choices again" : wallet.included ? "Still counts in Total Budget" : "Not in Total Budget"}
              onPress={() => void flags({ hidden: !wallet.hidden })} />
          </View>
          </View>
          {wallet.id === cashWalletId && <Text style={ui.caption}>Cash is your default wallet. It stays first and cannot be renamed or deleted.</Text>}

          {confirmingDelete && <CenteredPopup plain onClose={() => setConfirmingDelete(false)} busy={busy} footer={<>
            <BulsaButton destructive title={busy ? "Deleting…" : "Delete Wallet"} disabled={busy} onPress={() => void deleteWallet()} />
            <BulsaButton secondary title="Keep Wallet" disabled={busy} onPress={() => setConfirmingDelete(false)} />
          </>}>
            <View style={{ alignItems: "center", gap: 8 }}>
              <IconTile icon={Icons.trash} size={56} tone="warning" />
              <Text accessibilityRole="header" style={[ui.heading, { textAlign: "center" }]}>{`Delete ${wallet.name}?`}</Text>
              <Text style={[ui.caption, { textAlign: "center" }]}>It has no records. This cannot be undone.</Text>
            </View>
            {!!error && <Text accessibilityLiveRegion="polite" style={[ui.error, { textAlign: "center" }]}>{error}</Text>}
          </CenteredPopup>}

          {editingName && <CenteredPopup plain onClose={closeRename} busy={busy} footer={<>
            <BulsaButton title={busy ? "Saving…" : "Save Name"} disabled={busy} onPress={() => void saveName()} />
            <BulsaButton secondary title="Cancel" disabled={busy} onPress={closeRename} />
          </>}>
            <Text accessibilityRole="header" style={[ui.heading, { textAlign: "center" }]}>Rename Wallet</Text>
            <Field grouped label="Wallet Name" value={draftName} autoFocus editable={!busy} style={{ borderWidth: 2, borderColor: C.accent }}
              onChangeText={value => { setDraftName(value); if (error) clearError(); }}
              issue={error || undefined} />
          </CenteredPopup>}
        </>
      )}
      {!!error && !editingName && (
        <Text style={ui.error} accessibilityLiveRegion="polite">{error}</Text>
      )}
    </BulsaScreen>
  );
}
