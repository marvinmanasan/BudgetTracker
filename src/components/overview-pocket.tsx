import { useIsFocused } from 'expo-router';
import { memo } from 'react';
import { useMoneyHidden } from '../hooks/money-privacy';
import { useMoneyMoved } from '../hooks/money-moved';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useCurrentDate } from '../hooks/use-current-date';
import { toggleQuickAddFind, useQuickAddFind } from '../hooks/use-quick-add';
import { useResponsive } from '../hooks/use-responsive';
import { formatCentavos } from '../lib/money';
import { findPaper } from '../lib/overview';
import { Pocket, POCKET_HEIGHT, type PocketFind } from './pocket';
import { hideOrShow, TotalCard, TotalWords, useTotalLook, type TotalProps } from './total-card';

export { useTotalLook };

type HeroProps = TotalProps & { /** Room for a button beside the caption. */ tall?: boolean; find?: PocketFind | null };

/**
 * The Total Budget pocket of Overview and Wallets: a tap hides or shows the amounts, and after a
 * saved record its bill moves and the total counts, once.
 */
export function TotalPocket({ tall = false, find, ...words }: HeroProps) {
  const look = useTotalLook(), { contentWidth } = useResponsive();
  const moved = useMoneyMoved(useIsFocused());
  return <Pocket look={look} width={contentWidth} minHeight={POCKET_HEIGHT[tall ? 'wallets' : 'overview']} move={moved.playing} find={find} onPress={hideOrShow}>
    <TotalWords {...words} look={look} moved={moved} />
  </Pocket>;
}

/** Total Budget as it was chosen in Settings: in a pocket, or on a card. The card has no note paper. */
export function TotalHero({ tall, find, ...words }: HeroProps) {
  return useBulsaTheme().preferences.totalStyle === 'card' ? <TotalCard {...words} /> : <TotalPocket {...words} tall={tall} find={find} />;
}

// A fact is about one day: past midnight it is no longer "this week" for sure.
function useTodaysFind() {
  const find = useQuickAddFind(), today = useCurrentDate();
  return find?.date === today ? find : null;
}

export const OverviewPocket = memo(function OverviewPocket({ totalCentavos, spentTodayCentavos }: { totalCentavos: number; spentTodayCentavos: number }) {
  const find = useTodaysFind(), hidden = useMoneyHidden();
  return <TotalHero totalCentavos={totalCentavos} caption={hidden ? 'Across your included wallets' : spentTodayCentavos > 0 ? `${formatCentavos(spentTodayCentavos)} spent today` : 'Nothing spent yet today'}
    find={find && { ...findPaper(find.fact, hidden), open: find.open, onPress: toggleQuickAddFind }} />;
});
