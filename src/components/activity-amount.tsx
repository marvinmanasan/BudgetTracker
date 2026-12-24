import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { Text } from 'react-native';
import { displayText } from '../constants/type';

import type { ActivityRow } from '../lib/activity';
import { formatCentavos } from '../lib/money';

/** Signed record amount: expense −₱ in warning, income +₱ in income colour, transfers in text colour. */
export function activityAmountText(item: Pick<ActivityRow, 'amount' | 'type'>) {
  const sign = item.type === 'transfer' ? '' : item.amount > 0 ? '+' : item.amount < 0 ? '−' : '';
  return `${sign}${formatCentavos(Math.abs(item.amount))}`;
}

// hero = the big figure on Record details; wide = alone beside the icon, so it may use all the room; plain = text colour (used on selected rows).
export function ActivityAmount({ item, hero = false, plain = false, wide = false }: { item: ActivityRow; hero?: boolean; plain?: boolean; wide?: boolean }) {
  const { colors: C } = useBulsaTheme();
  const color = plain ? C.text : item.type === 'income' ? C.income : item.type === 'expense' ? C.warning : C.text;
  return <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}
    style={{ color, ...(hero ? displayText(C, 36, 44) : { fontSize: 16, lineHeight: 24, fontWeight: '600' as const }), textAlign: hero ? 'center' : 'right', ...(hero ? { alignSelf: 'stretch' as const } : { flexShrink: 1, maxWidth: wide ? '100%' as const : '55%' as const }) }}>
    {activityAmountText(item)}
  </Text>;
}
