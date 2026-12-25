import { useBulsaStyles } from '@/hooks/use-bulsa-theme';
import { interactionSound, type InteractionSound } from '@/services/feedback';
import type { BulsaColors } from '@/constants/bulsa';
import { buttonShadow, primaryFace, primaryShadow } from '@/constants/raised';
import { StyleSheet, Text } from "react-native";
import type { SymbolName } from '@/lib/category-icons';
import { BulsaSymbol } from './bulsa-symbol';
import { PressableMoves, usePushIn } from './motion-views';

type BulsaButtonProps = {
  title: string;
  accessibilityLabel?: string;
  /** Before the title. */
  icon?: SymbolName;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
  selected?: boolean;
  destructive?: boolean;
  sound?: InteractionSound | false;
};

export function BulsaButton({
  title,
  accessibilityLabel,
  icon,
  onPress,
  secondary = false,
  disabled = false,
  selected,
  destructive = false,
  sound = destructive ? 'delete' : 'tap',
}: BulsaButtonProps) {
  const styles = useBulsaStyles(createStyles);
  const push = usePushIn();
  return (
    <PressableMoves
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={() => { if (sound) interactionSound(sound); onPress(); }}
      onPressIn={push.onPressIn}
      onPressOut={push.onPressOut}
      style={[
        styles.button,
        secondary && styles.secondary,
        selected && styles.selected,
        destructive && styles.destructive,
        !secondary && !selected && !destructive && styles.main,
        icon && styles.withIcon,
        disabled && styles.disabled,
        push.style,
      ]}
    >
      {icon && <BulsaSymbol filled={!secondary} name={icon} size={20} tintColor={(secondary ? styles.secondaryLabel : styles.label).color} accessible={false} />}
      <Text style={[styles.label, icon && styles.shrink, secondary && styles.secondaryLabel, selected && styles.selectedLabel, destructive && styles.destructiveLabel]}>
        {title}
      </Text>
    </PressableMoves>
  );
}

const createStyles = (LightColors: BulsaColors) => StyleSheet.create({
  button: {
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: LightColors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  withIcon: { flexDirection: 'row', gap: 8 },
  shrink: { flexShrink: 1 },
  // The flat color shows where the gradient cannot be drawn.
  main: { backgroundImage: primaryFace(LightColors), boxShadow: primaryShadow(LightColors) },
  secondary: { backgroundColor: LightColors.button, boxShadow: buttonShadow(LightColors) },
  selected: { borderWidth: 2, borderColor: LightColors.accent, backgroundColor: LightColors.selected, boxShadow: undefined, paddingHorizontal: 14, paddingVertical: 8 },
  destructive: { backgroundColor: LightColors.button, borderWidth: 1.5, borderColor: LightColors.warning },
  selectedLabel: { color: LightColors.text },
  destructiveLabel: { color: LightColors.warning },
  disabled: { opacity: 0.75 },
  label: { fontSize: 16, lineHeight: 24, fontWeight: "600", textAlign: "center", color: LightColors.onPrimary },
  secondaryLabel: { color: LightColors.accent },
});
