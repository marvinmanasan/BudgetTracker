import { useBulsaStyles } from '@/hooks/use-bulsa-theme';
import { interactionSound, type InteractionSound } from '@/services/feedback';
import { Motion } from '@/constants/motion';
import type { BulsaColors } from '@/constants/bulsa';
import { buttonShadow, primaryFace, primaryShadow } from '@/constants/raised';
import { Pressable, StyleSheet, Text } from "react-native";

type BulsaButtonProps = {
  title: string;
  accessibilityLabel?: string;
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
  onPress,
  secondary = false,
  disabled = false,
  selected,
  destructive = false,
  sound = destructive ? 'delete' : 'tap',
}: BulsaButtonProps) {
  const styles = useBulsaStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={() => { if (sound) interactionSound(sound); onPress(); }}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondary,
        selected && styles.selected,
        destructive && styles.destructive,
        !secondary && !selected && !destructive && styles.main,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.label, secondary && styles.secondaryLabel, selected && styles.selectedLabel, destructive && styles.destructiveLabel]}>
        {title}
      </Text>
    </Pressable>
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
  // The flat color shows where the gradient cannot be drawn.
  main: { backgroundImage: primaryFace(LightColors), boxShadow: primaryShadow(LightColors) },
  secondary: { backgroundColor: LightColors.button, boxShadow: buttonShadow(LightColors) },
  selected: { borderWidth: 2, borderColor: LightColors.accent, backgroundColor: LightColors.selected, boxShadow: undefined, paddingHorizontal: 14, paddingVertical: 8 },
  destructive: { backgroundColor: LightColors.button, borderWidth: 1.5, borderColor: LightColors.warning },
  selectedLabel: { color: LightColors.text },
  destructiveLabel: { color: LightColors.warning },
  pressed: Motion.pressWide.look,
  disabled: { opacity: 0.75 },
  label: { fontSize: 16, lineHeight: 24, fontWeight: "600", textAlign: "center", color: LightColors.onPrimary },
  secondaryLabel: { color: LightColors.accent },
});
