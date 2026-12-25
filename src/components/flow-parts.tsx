// Small parts of the look shared by the forms, Budgets and Activity.
import { useWindowDimensions, View } from 'react-native';
import type { BulsaColors } from '../constants/bulsa';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { DEFAULT_PREFERENCES } from '../lib/preferences';
import { amountFont, MoneyText, type MoneyTextProps } from './money-text';

/** Face of a control that lies on the page: a ring and a thin shadow lift it off the cloth. */
export const raised = (C: BulsaColors) => ({ backgroundColor: C.button, boxShadow: `0px 0px 0px 1px ${C.ring}, 0px 1px 2px ${C.shadow}` });

/** An amount in the look's font. Budgets, Activity and the forms need real amounts, so it never follows the hide switch. */
export function RealMoney({ color, ...props }: Omit<MoneyTextProps, 'font' | 'color' | 'hidden'> & { color?: string }) {
  const { colors: C, preferences } = useBulsaTheme();
  return <MoneyText {...props} hidden={false} color={color ?? C.text} font={amountFont(preferences.themeStyle ?? DEFAULT_PREFERENCES.themeStyle, C.font)} />;
}

/** The main amount of a review popup, in the color of its sign. It gets smaller instead of being cut. */
export function ReviewAmount({ centavos, sign }: { centavos: number; sign?: '+' | '−' }) {
  const { colors: C } = useBulsaTheme();
  const { width } = useWindowDimensions();
  // The popup keeps 16 around it and 20 inside.
  return <RealMoney centavos={centavos} sign={sign} size={36} lineHeight={44} centsSize={24} centsOpacity={0.8} maxWidth={Math.min(520, width - 32) - 42}
    color={sign === '−' ? C.warning : sign ? C.income : C.text} />;
}
/** The sign of a correction; none when nothing changes. */
export const signOf = (centavos: number) => centavos < 0 ? '−' : centavos > 0 ? '+' : undefined;

/** The thin line between two groups in one card. */
export function Divider() {
  const { colors: C } = useBulsaTheme();
  return <View style={{ height: 1, alignSelf: 'stretch', backgroundColor: C.track }} />;
}
