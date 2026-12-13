import { ActivityScreen } from '@/components/activity-screen';

// Wallet Activity opened from a wallet: the same Activity list as its own screen, with the
// `wallet` filter preselected and a Back button that returns to the wallet.
export default function WalletActivity() {
  return <ActivityScreen standalone />;
}
