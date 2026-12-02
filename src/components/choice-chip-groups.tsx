import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SymbolView } from 'expo-symbols';
import type { BulsaColors } from '../constants/bulsa';
import { useBulsaStyles } from '../hooks/use-bulsa-theme';

export type ChoiceChipOption = { id: string; name: string };
export type ChoiceChipSection = { title?: string; options: ChoiceChipOption[] };

const choiceSymbols = {
  food: { ios: 'fork.knife', android: 'restaurant', web: 'restaurant' },
  transport: { ios: 'car', android: 'commute', web: 'commute' },
  bills: { ios: 'doc.text', android: 'receipt_long', web: 'receipt_long' },
  shopping: { ios: 'bag', android: 'shopping_bag', web: 'shopping_bag' },
  school: { ios: 'book', android: 'school', web: 'school' },
  other: { ios: 'square.grid.2x2', android: 'category', web: 'category' },
  salary: { ios: 'dollarsign.circle', android: 'payments', web: 'payments' },
  allowance: { ios: 'wallet.pass', android: 'account_balance_wallet', web: 'account_balance_wallet' },
  freelance: { ios: 'laptopcomputer', android: 'laptop_mac', web: 'laptop_mac' },
  business: { ios: 'building.2', android: 'storefront', web: 'storefront' },
  gift: { ios: 'gift', android: 'redeem', web: 'redeem' },
  custom: { ios: 'tag', android: 'sell', web: 'sell' },
} as const;
const selectedSymbol = { ios: 'checkmark', android: 'check', web: 'check' } as const;
function symbolForChoice(name: string, selected: boolean) {
  if (selected) return selectedSymbol;
  return choiceSymbols[name.trim().toLowerCase() as keyof typeof choiceSymbols] ?? choiceSymbols.custom;
}

export function ChoiceChipGroups({ label, sections, value, disabled = false, onChange }: {
  label: string; sections: ChoiceChipSection[]; value: string; disabled?: boolean; onChange: (value: string) => void;
}) {
  const styles = useBulsaStyles(createStyles);
  const { width } = useWindowDimensions();
  const threeColumns = width >= 360;
  const columnBasis = threeColumns ? '31.5%' : '48%';
  const columnMax = threeColumns ? '32.5%' : '49%';
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.group}>
    {sections.filter(section => section.options.length > 0).map((section, index) => <View key={section.title || `choices-${index}`} style={styles.section}>
      {!!section.title && <Text accessibilityRole="header" style={styles.sectionTitle}>{section.title}</Text>}
      <View style={styles.chips}>
        {section.options.map(option => {
          const selected = value === option.name;
          return <Pressable
            key={option.id}
            accessibilityRole="radio"
            accessibilityLabel={option.name}
            accessibilityState={{ checked: selected, disabled }}
            disabled={disabled}
            onPress={() => onChange(option.name)}
            style={({ pressed }) => [styles.chip, threeColumns && styles.threeColumnChip, { flexBasis: columnBasis, maxWidth: columnMax }, selected && styles.selected, pressed && !disabled && styles.pressed]}
          >
            <View style={[styles.icon, selected && styles.selectedIcon]}>
            <SymbolView name={symbolForChoice(option.name, selected)} size={18} tintColor={selected ? styles.selectedIconColor.color : styles.iconColor.color} accessible={false} />
            </View>
            <Text numberOfLines={2} style={[styles.chipText, threeColumns && styles.threeColumnText, selected && styles.selectedText]}>{option.name}</Text>
          </Pressable>;
        })}
      </View>
    </View>)}
  </View>;
}

const createStyles = (C: BulsaColors) => StyleSheet.create({
  group: { gap: 14 },
  section: { gap: 8 },
  sectionTitle: { color: C.muted, fontSize: 14, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { flexGrow: 1, minHeight: 48, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6, paddingVertical: 4, justifyContent: 'center', borderRadius: 14, backgroundColor: C.soft, borderWidth: 1, borderColor: C.track },
  threeColumnChip: { gap: 2, paddingHorizontal: 4, justifyContent: 'flex-start' },
  selected: { backgroundColor: C.selected, borderColor: C.accent, borderWidth: 2 },
  icon: { width: 18, height: 18, borderRadius: 5, backgroundColor: C.background, alignItems: 'center', justifyContent: 'center' },
  selectedIcon: { backgroundColor: C.accent },
  iconColor: { color: C.accent },
  selectedIconColor: { color: C.onAccent },
  chipText: { color: C.text, fontSize: 16, flexShrink: 1 },
  threeColumnText: { fontSize: 16 },
  selectedText: { fontWeight: '700' },
  pressed: { opacity: 0.75 },
});
