import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useSafeRouter } from '../hooks/use-safe-router';
import type { Wallet } from '../types/wallet';
import { BulsaScreen } from './bulsa-screen';
import { BulsaButton } from './bulsa-button';
import { useUI } from './bulsa-form';
import { Icons, ListRow, walletIdIcon } from './bulsa-ui';

export function FirstUse({ wallets, children }: { wallets: Wallet[]; /** A picture under the title. */ children?: ReactNode }) {
  // Guarded pushes: a double tap opens one wallet form, not two. Back here closes the app (Android standard).
  const router = useSafeRouter();
  const ui = useUI();
  const { colors: C, saving, error, save } = useBulsaTheme();
  const visible = wallets.filter(wallet => !wallet.hidden);
  return <BulsaScreen>
    <View style={{ gap: 8 }}>
      <Text style={[ui.backLabel, { fontSize: 15, lineHeight: 20, fontWeight: '700' }]}>bulsa</Text>
      <Text accessibilityRole="header" style={ui.title}>Where Do You Keep Your Money?</Text>
      <Text style={[ui.body, { color: C.muted }]}>Choose a wallet and enter what’s in it today.</Text>
    </View>
    {children}
    <View style={[ui.card, { paddingVertical: 4, gap: 0 }]}>
      {visible.map((wallet, index) => <ListRow key={wallet.id} last={index === visible.length - 1} icon={walletIdIcon(wallet.id)} title={wallet.name} disabled={saving}
        onPress={() => router.push({ pathname: '/wallets/[id]', params: { id: wallet.id, setup: 'intro' } })} />)}
    </View>
    <View style={[ui.card, { paddingVertical: 0, gap: 0 }]}>
      <ListRow icon={Icons.plus} title="Add Another Wallet" disabled={saving} last
        onPress={() => router.push({ pathname: '/wallets/add', params: { setup: 'intro' } })} />
    </View>
    <BulsaButton secondary title="Skip for Now" disabled={saving} onPress={() => void save({ onboardingComplete: true })} />
    {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
  </BulsaScreen>;
}
