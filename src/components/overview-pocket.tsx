import { useIsFocused } from 'expo-router';
import { memo, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { toggleMoneyHidden, useMoneyHidden } from '../hooks/money-privacy';
import { useMoneyMoved } from '../hooks/money-moved';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useCurrentDate } from '../hooks/use-current-date';
import { toggleQuickAddFind, useQuickAddFind } from '../hooks/use-quick-add';
import { usePayday } from '../hooks/use-payday';
import { usePocketLook } from '../hooks/use-pocket-look';
import { useResponsive } from '../hooks/use-responsive';
import { findPaper } from '../lib/overview';
import { interactionSound } from '../services/feedback';
import { useUI } from './bulsa-form';
import { SelectionFade } from './motion-views';
import { MoneyText, POCKET_AMOUNT, POCKET_AMOUNT_SHIFT } from './money-text';
import { useAmountFont } from './overview-parts';
import { Pocket, PocketEye, POCKET_HEIGHT, type PocketFind } from './pocket';

const hideOrShow = () => { interactionSound('toggle'); toggleMoneyHidden(); };

/**
 * The Total Budget pocket of Overview and Wallets: a tap hides or shows the amounts, and after a
 * saved record its bill moves and the total counts, once.
 */
export function TotalPocket({ totalCentavos, caption, tall = false, find, beside, children }: {
  totalCentavos: number; caption: string; tall?: boolean; find?: PocketFind | null;
  /** Beside "Total Budget". */
  beside?: ReactNode;
  /** Between the amount and the caption. */
  children?: ReactNode;
}) {
  const look = usePocketLook(), font = useAmountFont();
  const { contentWidth, fontScale } = useResponsive();
  // The eye reaches down to the amount, until large text pushes the amount under it.
  const room = contentWidth - 48 - (fontScale < 1.3 ? 48 : 0);
  const moved = useMoneyMoved(useIsFocused());
  const label = [styles.label, { color: look.muted }];
  return <Pocket look={look} width={contentWidth} minHeight={POCKET_HEIGHT[tall ? 'wallets' : 'overview']} move={moved.playing} find={find} onPress={hideOrShow}>
    <View style={styles.top}><Text style={label}>Total Budget</Text>{beside}</View>
    <MoneyText centavos={totalCentavos} moved={moved} font={font} color={look.text} centsOpacity={look.centsOpacity} {...POCKET_AMOUNT}
      maxWidth={room} shift={POCKET_AMOUNT_SHIFT[look.style][tall ? 'wallets' : 'overview']} />
    {children}
    <Text style={label}>{caption}</Text>
    <PocketEye look={look} onPress={hideOrShow} />
  </Pocket>;
}

// A fact is about one day: past midnight it is no longer "this week" for sure.
function useTodaysFind() {
  const find = useQuickAddFind(), today = useCurrentDate();
  return find?.date === today ? find : null;
}

export const OverviewPocket = memo(function OverviewPocket({ totalCentavos }: { totalCentavos: number }) {
  const find = useTodaysFind(), hidden = useMoneyHidden();
  return <TotalPocket totalCentavos={totalCentavos} caption="Across your included wallets"
    find={find && { ...findPaper(find.fact, hidden), open: find.open, onPress: toggleQuickAddFind }} />;
});

export const Greeting = memo(function Greeting({ name }: { name: string }) {
  const ui = useUI();
  const { colors: C } = useBulsaTheme();
  // The open paper comes up over this line.
  const covered = !!useTodaysFind()?.open;
  // Under the payday card it keeps the usual distance.
  const underCard = !!usePayday().view?.until.showFirst;
  return <View style={!underCard && styles.greeting}>
    <Text accessibilityRole="header" style={ui.title}>{name ? `Hello, ${name}.` : 'Welcome to Bulsa'}</Text>
    <SelectionFade visible={!covered}><Text style={[styles.motto, { color: C.muted }]}>A little room for what matters.</Text></SelectionFade>
  </View>;
});

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', marginRight: 48 },
  label: { fontSize: 16, lineHeight: 24 },
  greeting: { marginTop: -16 },
  motto: { fontSize: 14, lineHeight: 20 },
});
