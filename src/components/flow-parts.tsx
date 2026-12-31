// Small parts of the look shared by the forms, Budgets and Activity.
import type { ReactNode } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import { useWindow } from '../hooks/use-fit';
import type { BulsaColors } from '../constants/bulsa';
import { buttonShadow } from '../constants/raised';
import { useBulsaLook, useBulsaTheme } from '../hooks/use-bulsa-theme';
import { DEFAULT_PREFERENCES } from '../lib/preferences';
import { popupContentWidth } from '../lib/responsive';
import { amountFont, MoneyText, type MoneyTextProps } from './money-text';

/** Face of a control that lies on the page: a ring and a thin shadow lift it off the cloth. */
export const raised = (C: BulsaColors) => ({ backgroundColor: C.button, boxShadow: buttonShadow(C) });

/** An amount in the look's font. Budgets, Activity and the forms need real amounts, so it never follows the hide switch. */
export function RealMoney({ color, ...props }: Omit<MoneyTextProps, 'font' | 'color' | 'hidden'> & { color?: string }) {
  const { colors: C, preferences } = useBulsaTheme();
  return <MoneyText {...props} hidden={false} color={color ?? C.text} font={amountFont(preferences.themeStyle ?? DEFAULT_PREFERENCES.themeStyle, C.font)} />;
}

/** The main amount of a review popup, in the color of its sign. It gets smaller instead of being cut. */
export function ReviewAmount({ centavos, sign }: { centavos: number; sign?: '+' | '−' }) {
  const { colors: C } = useBulsaLook();
  const { width } = useWindow();
  return <RealMoney centavos={centavos} sign={sign} size={36} lineHeight={44} centsSize={24} centsOpacity={0.8} maxWidth={popupContentWidth(width)}
    color={sign === '−' ? C.warning : sign ? C.income : C.text} />;
}
/** The sign of a correction; none when nothing changes. */
export const signOf = (centavos: number) => centavos < 0 ? '−' : centavos > 0 ? '+' : undefined;

/** Under a form's title: where its filled-in values come from. */
export function StartNote({ tile, title, text }: { tile: ReactNode; title: string; text: string }) {
  const { colors: C } = useBulsaLook();
  return <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 20, backgroundColor: C.selected }}>
    {tile}
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text style={{ fontSize: 16, lineHeight: 24, fontWeight: '600', color: C.text }}>{title}</Text>
      <Text style={{ fontSize: 14, lineHeight: 20, color: C.text }}>{text}</Text>
    </View>
  </View>;
}

/** The thin line between two groups in one card. */
export function Divider() {
  const { colors: C } = useBulsaLook();
  return <View style={{ height: 1, alignSelf: 'stretch', backgroundColor: C.track }} />;
}

/** The line above a row with an icon tile. It starts under the text, not under the tile. */
export function RowLine({ top = 0, inset = 0 }: { top?: number; inset?: number }) {
  const { colors: C } = useBulsaLook();
  const { fontScale } = useWindowDimensions();
  // The tile grows with the text up to 1.5 times (see IconTile); 12 is the gap after it.
  return <View pointerEvents="none" style={{ position: 'absolute', top, left: inset + Math.ceil(40 * Math.min(1.5, fontScale)) + 12, right: inset, height: 1, backgroundColor: C.track }} />;
}
