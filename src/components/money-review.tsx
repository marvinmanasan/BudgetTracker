import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import type { deriveBalances } from '../lib/ledger';
import { formatCentavos } from '../lib/money';
import { orderWallets } from '../lib/wallet-order';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { IconTile, Icons } from './bulsa-ui';

type Balances = ReturnType<typeof deriveBalances>;
type NegativeExplanation = string | ((wallet: Balances['wallets'][number], previousBalance: number) => string);

// Review rows (redesign): name on the left, "before → after" on the right with the new value bold.
// The amounts stay on one line and shrink to fit; on tight widths they wrap under the name.
export function MoneyReview({ before, after, walletIds, negativeExplanation = 'Corrected records exceed recorded funding. You can save this correction. Existing transfers and adjustments stay unchanged.' }: { before: Balances; after: Balances; walletIds: (string | null | undefined)[]; negativeExplanation?: NegativeExplanation }) {
  const { colors: C, preferences } = useBulsaTheme();
  const previous = new Map(before.wallets.map(w => [w.id, w.balanceCentavos]));
  const row = (key: string, name: ReactNode, from: number, to: number, notes?: ReactNode) => <View key={key} style={{ minHeight: 56, paddingVertical: 8, justifyContent: 'center', gap: 4, borderBottomWidth: 1, borderColor: C.track }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, rowGap: 2 }}>
      {name}
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ flexShrink: 1, fontSize: 14, lineHeight: 21, color: C.text, fontVariant: ['tabular-nums'] }}>
        {formatCentavos(from)} → <Text style={{ fontWeight: '700', color: to < 0 ? C.warning : C.text }}>{formatCentavos(to)}</Text>
      </Text>
    </View>
    {notes}
  </View>;
  return <View style={{ borderTopWidth: 1, borderColor: C.track }}>
    {row('total', <Text style={{ flexShrink: 1, fontSize: 16, lineHeight: 24, fontWeight: '600', color: C.text }}>Total Budget</Text>, before.totalCentavos, after.totalCentavos)}
    {orderWallets(after.wallets.filter(w => walletIds.includes(w.id)), preferences.walletOrder).map(wallet => row(wallet.id,
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1, minWidth: 0 }}>
        <IconTile icon={wallet.name.trim().toLowerCase() === 'cash' ? Icons.cash : Icons.wallet} size={32} />
        <Text style={{ flexShrink: 1, fontSize: 16, lineHeight: 24, color: C.text }}>{wallet.name}</Text>
      </View>,
      previous.get(wallet.id)!, wallet.balanceCentavos, <>
        {!wallet.configured && <Text style={{ fontSize: 14, lineHeight: 21, color: C.muted }}>Starting balance setup required.</Text>}
        {wallet.balanceCentavos < 0 && <Text style={{ fontSize: 14, lineHeight: 21, color: C.warning }}>{typeof negativeExplanation === 'function'
          ? negativeExplanation(wallet, previous.get(wallet.id)!)
          : negativeExplanation}</Text>}
      </>))}
  </View>;
}
