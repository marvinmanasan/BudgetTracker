import { withInteractionSound } from '../../services/feedback';
import { useBulsaTheme } from '../../hooks/use-bulsa-theme';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { BackButton, Field, useUI } from '../../components/bulsa-form';
import { BulsaButton } from '../../components/bulsa-button';
import { BulsaScreen } from '../../components/bulsa-screen';
import { BulsaSymbol } from '../../components/bulsa-symbol';
import { AmountCard, IconTile, Icons, InfoHint } from '../../components/bulsa-ui';
import { showSavedMessage } from '../../components/saved-toast';
import { useDiscardGuard } from '../../hooks/use-discard-guard';
import { useSaveAction } from '../../hooks/use-ledger';
import { newRecordId, parseBalance } from '../../lib/form-money';
import { duplicateWalletName, createWallet } from '../../storage/wallets';

// Add Wallet (2026-12 redesign, "Add wallet" draft): icon + title header, name card, big starting
// balance card, Include switch card, the starting-balance explainer, and Add Wallet pinned at the bottom.
export default function AddWallet() {
  const router = useRouter();
  const { setup } = useLocalSearchParams<{ setup?: string }>();
  const ui = useUI();
  const { colors: C, save: savePreferences } = useBulsaTheme();
  const [id] = useState(() => newRecordId('wallet'));
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [included, setIncluded] = useState(true);
  const { busy, error, run, clearError } = useSaveAction();
  // A typed name or balance, or a changed Include switch, asks before leaving; a saved wallet leaves without asking.
  const { discardPopup, allowLeave } = useDiscardGuard(name !== '' || amount !== '' || !included, { busy });
  async function save() {
    const saved = await run(async () => {
      const openingCentavos = parseBalance(amount);
      if (openingCentavos === null) throw new Error('Enter a starting balance with up to two decimal places. Zero is allowed.');
      await createWallet({ id, name, openingCentavos, included });
      if (setup === 'intro') await savePreferences({ onboardingComplete: true });
    });
    if (saved) {
      allowLeave();
      showSavedMessage('Wallet added.');
      router.back();
    }
  }
  return <BulsaScreen header={<BackButton disabled={busy} />} footer={<>
    {!!error && error !== duplicateWalletName && <Text style={ui.error} accessibilityLiveRegion="polite">{error}</Text>}
    <BulsaButton title={busy ? 'Saving…' : 'Add Wallet'} disabled={busy} onPress={() => void save()} />
  </>}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <IconTile icon={Icons.wallet} size={48} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text accessibilityRole="header" style={ui.title}>Add Wallet</Text>
        <Text style={ui.caption}>A money source you track yourself.</Text>
      </View>
    </View>
    <Field label="Wallet Name" value={name} onChangeText={value => { setName(value); if (error === duplicateWalletName) clearError(); }} maxLength={60} editable={!busy} placeholder="My Bank"
      issue={error === duplicateWalletName ? error : undefined} />
    <AmountCard label="Starting Balance (PHP)" emphasis value={amount} onChangeText={setAmount} editable={!busy} keyboardType="numbers-and-punctuation" />
    {setup === 'intro' && <InfoHint text="If you have ₱500 today, enter 500. You can also start at zero." />}
    <View style={{ backgroundColor: C.surface, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 4, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Text style={{ flex: 1, minWidth: 0, fontSize: 16, lineHeight: 24, fontWeight: '500', color: C.text }}>Include in Total Budget</Text>
      <Switch hitSlop={12} trackColor={{ false: C.track, true: C.accent }} thumbColor={C.switchThumb} accessibilityLabel="Include in Total Budget" value={included} onValueChange={withInteractionSound(setIncluded, 'toggle')} disabled={busy} />
    </View>
    {setup !== 'intro' && <View style={{ backgroundColor: C.soft, borderRadius: 20, padding: 18, flexDirection: 'row', gap: 10 }}>
      <BulsaSymbol name={Icons.info} size={20} tintColor={C.accent} accessible={false} style={{ marginTop: 2 }} />
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <Text style={ui.body}>Enter the balance before the transactions you will record.</Text>
        <Text style={ui.caption}>Start at ₱1,000, then record a ₱100 expense, and ₱900 remains. Starting balance is not income.</Text>
      </View>
    </View>}
    {discardPopup}
  </BulsaScreen>;
}
