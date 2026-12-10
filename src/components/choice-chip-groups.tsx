import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useResponsive } from '../hooks/use-responsive';
import { chipColumns, chipIconSize, columnWidth, estimateTextWidth, longestWord } from '../lib/responsive';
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
  const { fontScale, contentWidth } = useResponsive();
  const word = longestWord(sections.flatMap(section => section.options.map(option => option.name)));
  // Real widths once laid out; until then, estimates. Chips sit inside a card (18 dp padding each side).
  const [grid, setGrid] = useState(0);
  const [measured, setMeasured] = useState({ word: '', scale: 0, width: 0 });
  const gridWidth = grid || Math.max(0, contentWidth - 36);
  const wordWidth = measured.word === word && measured.scale === fontScale ? measured.width : estimateTextWidth(word, 16, fontScale, true);
  // Fewer columns until the longest word fits on one line, so words are never split.
  // On Android the icon is a font glyph that grows with the phone font setting, so its box grows with it.
  const icon = chipIconSize(fontScale);
  const iconBox = { width: icon, height: icon };
  const columns = chipColumns({ gridWidth, wordWidth, gap: 6, icon });
  const threeColumns = columns === 3;
  const chipWidth = columnWidth(gridWidth, 6, columns);
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.group}>
    <Text key={`${word}-${fontScale}`} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" numberOfLines={1}
      style={[styles.chipText, styles.selectedText, styles.measure]} onLayout={({ nativeEvent }) => {
        const width = Math.ceil(nativeEvent.layout.width);
        setMeasured(previous => previous.word === word && previous.scale === fontScale && previous.width === width ? previous : { word, scale: fontScale, width });
      }}>{word}</Text>
    {sections.filter(section => section.options.length > 0).map((section, index) => <View key={section.title || `choices-${index}`} style={styles.section}>
      {!!section.title && <Text accessibilityRole="header" style={styles.sectionTitle}>{section.title}</Text>}
      <View style={styles.chips} onLayout={({ nativeEvent }) => {
        const width = Math.floor(nativeEvent.layout.width);
        setGrid(previous => (previous === width ? previous : width));
      }}>
        {section.options.map(option => {
          const selected = value === option.name;
          return <Pressable
            key={option.id}
            accessibilityRole="radio"
            accessibilityLabel={option.name}
            accessibilityState={{ checked: selected, disabled }}
            disabled={disabled}
            onPress={() => onChange(option.name)}
            style={({ pressed }) => [styles.chip, threeColumns && styles.threeColumnChip, { width: chipWidth }, selected && styles.selected, pressed && !disabled && styles.pressed]}
          >
            <View style={[styles.icon, iconBox, selected && styles.selectedIcon]}>
            <SymbolView name={symbolForChoice(option.name, selected)} size={18} style={iconBox} tintColor={selected ? styles.selectedIconColor.color : styles.iconColor.color} accessible={false} />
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
  measure: { position: 'absolute', opacity: 0, left: 0, top: 0 },
  chip: { minHeight: 48, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6, paddingVertical: 4, justifyContent: 'center', borderRadius: 14, backgroundColor: C.soft, borderWidth: 1, borderColor: C.track },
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
