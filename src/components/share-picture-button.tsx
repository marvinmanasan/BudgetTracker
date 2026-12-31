import { Pressable, StyleSheet, Text } from 'react-native';
import { Motion } from '../constants/motion';
import { SHAPE } from '../constants/shape';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { interactionSound } from '../services/feedback';
import { BulsaSymbol } from './bulsa-symbol';
import { LABEL_ROOM } from '../constants/type';

const SHARE = { ios: 'square.and.arrow.up', android: 'share', web: 'share' } as const;

/** The main button of the month wrap: BulsaButton's look with an icon. */
export function SharePictureButton({ disabled, onPress }: { disabled: boolean; onPress: () => void }) {
  const { colors: C } = useBulsaLook();
  return <Pressable accessibilityRole="button" accessibilityLabel="Share Picture" accessibilityState={{ disabled }} disabled={disabled} onPress={() => { interactionSound('tap'); onPress(); }}
    style={({ pressed }) => [styles.button, { backgroundColor: C.primary }, pressed && Motion.pressWide.look, disabled && styles.disabled]}>
    <BulsaSymbol name={SHARE} size={20} tintColor={C.onPrimary} accessible={false} />
    <Text style={[styles.label, { color: C.onPrimary }]}>Share Picture{LABEL_ROOM}</Text>
  </Pressable>;
}
const styles = StyleSheet.create({
  button: { minHeight: 54, paddingHorizontal: 16, paddingVertical: 10, borderRadius: SHAPE.button, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.75 },
  label: { flexShrink: 1, fontSize: 16, lineHeight: 24, fontWeight: '600', textAlign: 'center' },
});
