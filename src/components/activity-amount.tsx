import type { BulsaColors } from '../constants/bulsa';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { Text } from 'react-native';
import { displayText } from '../constants/type';
import { useResponsive } from '../hooks/use-responsive';
import { RealMoney } from './flow-parts';

import type { ActivityRow } from '../lib/activity';
import { formatCentavos } from '../lib/money';

const amountColor = (item: ActivityRow, C: BulsaColors) => item.type === 'income' ? C.income : C.text;

/** Signed record amount: income +₱ in income colour, expense −₱ and transfers in text colour. */
export function activityAmountText(item: Pick<ActivityRow, 'amount' | 'type'>) {
  const sign = item.type === 'transfer' ? '' : item.amount > 0 ? '+' : item.amount < 0 ? '−' : '';
  return `${sign}${formatCentavos(Math.abs(item.amount))}`;
}

/** The big figure on Record details, beside its icon. room: what the icon takes. */
export function ActivityHeroAmount({ item, room }: { item: ActivityRow; room: number }) {
  const { colors: C } = useBulsaLook();
  const { contentWidth } = useResponsive();
  return <RealMoney centavos={Math.abs(item.amount)} sign={item.type === 'transfer' || !item.amount ? undefined : item.amount > 0 ? '+' : '−'} color={amountColor(item, C)}
    size={40} lineHeight={48} centsSize={24} maxWidth={contentWidth - room} />;
}

// wide = alone beside the icon, so it may use all the room; plain = text colour (used on selected rows).
export function ActivityAmount({ item, plain = false, wide = false }: { item: ActivityRow; plain?: boolean; wide?: boolean }) {
  const { colors: C } = useBulsaLook();
  return <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}
    style={{ color: plain ? C.text : amountColor(item, C), ...displayText(C, 16, 24), textAlign: 'right', flexShrink: 1, maxWidth: wide ? '100%' : '55%' }}>
    {activityAmountText(item)}
  </Text>;
}
