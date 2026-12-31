import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Motion } from '../constants/motion';
import { SHAPE } from '../constants/shape';
import { useResponsive } from '../hooks/use-responsive';
import { useCategoryIcons } from '../hooks/use-category-icons';
import { columnWidth, estimateTextWidth, fitColumns, longestWord } from '../lib/responsive';
import type { SymbolName } from '../lib/category-icons';
import type { BulsaColors } from '../constants/bulsa';
import { useBulsaStyles } from '../hooks/use-bulsa-theme';
import { interactionSound } from '../services/feedback';
import { BulsaSymbol } from './bulsa-symbol';
import { IconTile, Icons } from './bulsa-ui';

// icon: optional override (e.g. a custom category's freshly chosen icon); otherwise the
// category's own icon (preset, saved custom icon, or the tag).
export type ChoiceChipOption = { id: string; name: string; icon?: SymbolName };
export type ChoiceChipSection = { title?: string; options: ChoiceChipOption[] };

const GAP = 4;
/** Room a tile needs beside its longest word: 2 dp border and 1 dp padding on each side, plus a 2 dp safety margin. */
export const TILE_OVERHEAD = 2 * 2 + 2 * 1 + 2;

/**
 * Category / source choices. Categories are round icons with the name under them, in an equal-width
 * grid of up to four columns. Fewer columns are used until the longest word fits on one line, so words
 * are never split, on narrow phones and with large phone font settings. pills: names only, side by side.
 * add: the "New" choice after the first section.
 */
export function ChoiceChipGroups({ label, sections, value, disabled = false, onChange, pills = false, add }: {
  label: string; sections: ChoiceChipSection[]; value: string; disabled?: boolean; onChange: (value: string) => void; pills?: boolean; add?: { label: string; onPress: () => void };
}) {
  const styles = useBulsaStyles(createStyles);
  const { fontScale, contentWidth } = useResponsive();
  const { symbolFor } = useCategoryIcons();
  const word = longestWord(sections.flatMap(section => section.options.map(option => option.name)));
  // Real widths once laid out; until then, estimates.
  const [grid, setGrid] = useState(0);
  const [measured, setMeasured] = useState({ word: '', scale: 0, width: 0 });
  const gridWidth = grid || contentWidth;
  const wordWidth = measured.word === word && measured.scale === fontScale ? measured.width : estimateTextWidth(word, 14, fontScale);
  const columns = fitColumns({ available: gridWidth, gap: GAP, minItemWidth: wordWidth + TILE_OVERHEAD, max: 4 });
  const cell = pills ? null : { width: columnWidth(gridWidth, GAP, columns) };
  const shape = pills ? styles.pill : styles.tile;
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.group}>
    {!pills && <Text key={`${word}-${fontScale}`} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" numberOfLines={1}
      style={[styles.name, styles.chosenName, styles.measure]} onLayout={({ nativeEvent }) => {
        const width = Math.ceil(nativeEvent.layout.width);
        setMeasured(previous => previous.word === word && previous.scale === fontScale && previous.width === width ? previous : { word, scale: fontScale, width });
      }}>{word}</Text>}
    {sections.map((section, index) => (section.options.length > 0 || (index === 0 && add)) && <View key={section.title || `choices-${index}`} style={styles.section}>
      {!!section.title && <Text accessibilityRole="header" style={styles.sectionTitle}>{section.title}</Text>}
      <View style={[styles.choices, pills && styles.pills]} onLayout={({ nativeEvent }) => {
        const width = Math.floor(nativeEvent.layout.width);
        setGrid(previous => (previous === width ? previous : width));
      }}>
        {section.options.map(option => {
          const on = value === option.name, icon = option.icon ?? symbolFor(option.name);
          return <Pressable key={option.id} accessibilityRole="radio" accessibilityLabel={option.name} accessibilityState={{ checked: on, disabled }} disabled={disabled}
            onPress={() => { interactionSound('tap'); onChange(option.name); }} style={({ pressed }) => [shape, cell, on && styles.chosen, disabled && styles.off, pressed && Motion.pressWide.look]}>
            {!pills ? <IconTile icon={icon} size={42} /> : !!icon.emoji && <BulsaSymbol name={icon} size={20} accessible={false} />}
            <Text style={[styles.name, pills ? styles.pillName : styles.tileName, on && styles.chosenName]}>{option.name}</Text>
          </Pressable>;
        })}
        {index === 0 && add && <Pressable accessibilityRole="button" accessibilityLabel={add.label} accessibilityState={{ disabled }} disabled={disabled}
          onPress={() => { interactionSound('tap'); add.onPress(); }} style={({ pressed }) => [shape, cell, disabled && styles.off, pressed && Motion.pressWide.look]}>
          {pills ? <BulsaSymbol name={Icons.plus} size={18} tintColor={styles.plus.color} accessible={false} />
            : <View style={[styles.newTile, { width: 42 * Math.min(1.5, fontScale), height: 42 * Math.min(1.5, fontScale) }]}><BulsaSymbol name={Icons.plus} size={20} tintColor={styles.plus.color} accessible={false} /></View>}
          <Text style={[styles.name, pills ? styles.pillName : styles.tileName]}>New</Text>
        </Pressable>}
      </View>
    </View>)}
  </View>;
}

const createStyles = (C: BulsaColors) => StyleSheet.create({
  group: { gap: 16 },
  section: { gap: 8 },
  sectionTitle: { color: C.muted, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  pills: { gap: 8 },
  measure: { position: 'absolute', opacity: 0, left: 0, top: 0 },
  // The border is always there, so choosing never changes the size.
  tile: { minHeight: 48, paddingVertical: 8, paddingHorizontal: 1, borderWidth: 2, borderColor: 'transparent', borderRadius: SHAPE.chip, alignItems: 'center', gap: 6 },
  pill: { minHeight: 48, maxWidth: '100%', paddingVertical: 6, paddingHorizontal: 14, borderWidth: 2, borderColor: C.soft, borderRadius: SHAPE.pill, backgroundColor: C.soft, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  chosen: { backgroundColor: C.selected, borderColor: C.accent },
  off: { opacity: 0.45 },
  name: { color: C.text, fontSize: 14, lineHeight: 18, fontWeight: '500' },
  tileName: { textAlign: 'center' },
  pillName: { flexShrink: 1, fontSize: 15, lineHeight: 20 },
  // The widest state, so it is also the one that is measured.
  chosenName: { fontWeight: '600' },
  newTile: { borderRadius: 32, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  plus: { color: C.accent },
});
