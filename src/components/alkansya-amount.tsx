import { memo, useEffect, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import type { MovedMoney } from '../hooks/money-moved';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { COIN_LANDS_MS } from './alkansya';
import { amountFont, MoneyText } from './money-text';

const STILL: MovedMoney = { waiting: null, playing: null };
let moves = 0;

/**
 * What a goal holds. It counts to its new value after a coin, a punch or an Undo. Another goal just
 * shows its amount. Always the real amount: this screen is not one that others look at.
 */
export const AlkansyaAmount = memo(function AlkansyaAmount({ goalId, savedCentavos, drops, width }: { goalId: string; savedCentavos: number; drops: number; width: number }) {
  const { colors: C, preferences } = useBulsaTheme();
  const still = useReducedMotion();
  const [state, setState] = useState({ goalId, savedCentavos, drops, moved: STILL, wait: 0 });
  let now = state;
  if (state.goalId !== goalId) now = { goalId, savedCentavos, drops, moved: STILL, wait: 0 };
  else if (state.savedCentavos !== savedCentavos) now = {
    goalId, savedCentavos, drops,
    // The old amount stays until the coin has landed.
    moved: still ? STILL : { waiting: state.moved.waiting ?? state.savedCentavos, playing: state.moved.playing },
    wait: drops !== state.drops && savedCentavos > state.savedCentavos ? COIN_LANDS_MS : 0,
  };
  if (now !== state) setState(now);
  const { moved, wait } = now;
  useEffect(() => {
    if (moved.waiting === null) return;
    const before = moved.waiting;
    const timer = setTimeout(() => setState(last => ({ ...last, moved: { waiting: null, playing: { id: ++moves, kind: 'income', before, after: last.savedCentavos } } })), wait);
    return () => clearTimeout(timer);
  }, [moved, wait]);
  return <MoneyText key={goalId} centavos={savedCentavos} moved={moved} font={amountFont(preferences.themeStyle, C.font)} color={C.text}
    size={36} lineHeight={44} centsSize={22} maxWidth={width} hidden={false} trim label="Saved" />;
});
