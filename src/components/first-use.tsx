import { Text, View } from 'react-native';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useSafeRouter } from '../hooks/use-safe-router';
import type { Wallet } from '../types/wallet';
import { BulsaScreen } from './bulsa-screen';
import { BulsaButton } from './bulsa-button';
import { useUI } from './bulsa-form';
import { Icons, ListRow, walletIdIcon } from './bulsa-ui';

export function FirstUse({ wallets }: { wallets: Wallet[] }) {
  // Guarded pushes: a double tap opens one wallet form, not two. Back here closes the app (Android standard).
  const router = useSafeRouter();
  const ui = useUI();
  const { saving, error, save } = useBulsaTheme();
  const visible = wallets.filter(wallet => !wallet.hidden);
  return <BulsaScreen>
    <Text accessibilityRole="header" style={ui.title}>Where Do You Keep Your Money?</Text>
    <Text style={ui.body}>Choose a wallet and enter what’s in it today.</Text>
    <View style={[ui.card, { paddingVertical: 4, gap: 0 }]}>
      {visible.map(wallet => <ListRow key={wallet.id} icon={walletIdIcon(wallet.id)} title={wallet.name} disabled={saving}
        onPress={() => router.push({ pathname: '/wallets/[id]', params: { id: wallet.id, setup: 'intro' } })} />)}
      <ListRow icon={Icons.plus} title="Add Another Wallet" disabled={saving} last
        onPress={() => router.push({ pathname: '/wallets/add', params: { setup: 'intro' } })} />
    </View>
    <BulsaButton secondary title="Skip for Now" disabled={saving} onPress={() => void save({ onboardingComplete: true })} />
    {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
  </BulsaScreen>;
}
