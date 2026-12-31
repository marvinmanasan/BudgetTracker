import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { displayText, liftHeading } from '../constants/type';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { BackButton } from './bulsa-form';

/**
 * The top of an inner screen: Back, the title beside it, and a small button at the end. Give it to
 * BulsaScreen's `header`, so it stays in place while the page scrolls. A long title wraps.
 */
export function ScreenTop({ title, onBack, disabled = false, backLabel, children }: {
  title: string; onBack?: () => void; disabled?: boolean; /** Said for Back, when it does not simply go back. */ backLabel?: string;
  /** At the end, such as "Add". It goes under the title when both do not fit. */ children?: ReactNode;
}) {
  const { colors: C } = useBulsaLook();
  return <View style={styles.row}>
    <BackButton round disabled={disabled} onPress={onBack} title={backLabel} />
    <View style={styles.rest}>
      <Text accessibilityRole="header" style={[styles.title, { color: C.text }, displayText(C, 24, 30), liftHeading(C)]}>{title}</Text>
      {children}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingBottom: 14 },
  rest: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8, rowGap: 6 },
  title: { flexShrink: 1 },
});
