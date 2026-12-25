import { Pressable } from 'react-native';
import { interactionSound } from '../services/feedback';
import { BulsaSymbol } from './bulsa-symbol';
import { raised } from './flow-parts';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';

// Round trash button for screen headers (spending limit, monthly limit).
export function HeaderDeleteButton({ accessibilityLabel, accessibilityHint, disabled = false, onPress }: {
  accessibilityLabel: string; accessibilityHint?: string; disabled?: boolean; onPress: () => void;
}) {
  const { colors } = useBulsaTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityHint={accessibilityHint}
    accessibilityState={{ disabled }} disabled={disabled} onPress={() => { interactionSound('open'); onPress(); }}
    style={({ pressed }) => ({
      minWidth: 48, minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center',
      ...raised(colors), opacity: disabled ? 0.4 : pressed ? 0.65 : 1,
    })}>
    <BulsaSymbol name={{ ios: 'trash', android: 'delete', web: 'delete' }} size={20} tintColor={colors.warning} accessible={false} />
  </Pressable>;
}
