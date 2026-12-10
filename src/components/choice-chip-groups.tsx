import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useResponsive } from '../hooks/use-responsive';
import { useCategoryIcons } from '../hooks/use-category-icons';
import { columnWidth, estimateTextWidth, fitColumns, longestWord } from '../lib/responsive';
import type { SymbolName } from '../lib/category-icons';
import type { BulsaColors } from '../constants/bulsa';
import { useBulsaStyles } from '../hooks/use-bulsa-theme';
import { Chip } from './bulsa-ui';

// icon: optional override (e.g. a custom category's freshly chosen icon); otherwise the
// category's own icon (preset, saved custom icon, or the tag).
export type ChoiceChipOption = { id: string; name: string; icon?: SymbolName };
// header: drawn above the section's chips, and shown even when the section has no options
// (e.g. the divider with the "New" chip above custom categories).
export type ChoiceChipSection = { title?: string; options: ChoiceChipOption[]; header?: ReactNode };

const GAP = 8;
// Width the chips' container loses to its card (padding and border) before it can be measured.
const CARD_INSET = 36;
/**
 * Room a selected stacked Chip needs beside its longest word (see Chip in bulsa-ui): 2 dp border and
 * 5 dp padding on each side, the check icon (its box grows with the phone font setting) and its 4 dp
 * gap, plus a 2 dp safety margin. Selected is the widest state, so no choice ever splits a word.
 */
export function selectedChipOverhead(fontScale = 1) {
  // 2px border each side + 5px padding each side + 2dp safety. The selected check wraps above the
  // label when needed (see Chip), so it no longer costs width.
  void fontScale;
  return 2 * 2 + 2 * 5 + 2;
}

/**
 * Category / source choices as stacked choice chips (icon above label) in an equal-width grid of up
 * to three columns. Fewer columns are used until the longest word fits on one line, so words are
 * never split, on narrow phones and with large phone font settings.
 */
export function ChoiceChipGroups({ label, sections, value, disabled = false, onChange }: {
  label: string; sections: ChoiceChipSection[]; value: string; disabled?: boolean; onChange: (value: string) => void;
}) {
  const styles = useBulsaStyles(createStyles);
  const { fontScale, contentWidth } = useResponsive();
  const { symbolFor } = useCategoryIcons();
  const word = longestWord(sections.flatMap(section => section.options.map(option => option.name)));
  // Real widths once laid out; until then, estimates.
  const [grid, setGrid] = useState(0);
  const [measured, setMeasured] = useState({ word: '', scale: 0, width: 0 });
  const gridWidth = grid || Math.max(0, contentWidth - CARD_INSET);
  const wordWidth = measured.word === word && measured.scale === fontScale ? measured.width : estimateTextWidth(word, 16, fontScale, true);
  const columns = fitColumns({ available: gridWidth, gap: GAP, minItemWidth: wordWidth + selectedChipOverhead(fontScale), max: 3 });
  const chipWidth = columnWidth(gridWidth, GAP, columns);
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.group}>
    <Text key={`${word}-${fontScale}`} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" numberOfLines={1}
      style={[styles.chipText, styles.measure]} onLayout={({ nativeEvent }) => {
        const width = Math.ceil(nativeEvent.layout.width);
        setMeasured(previous => previous.word === word && previous.scale === fontScale && previous.width === width ? previous : { word, scale: fontScale, width });
      }}>{word}</Text>
    {sections.filter(section => section.options.length > 0 || section.header).map((section, index) => <View key={section.title || `choices-${index}`} style={styles.section}>
      {section.header}
      {!!section.title && section.options.length > 0 && <Text accessibilityRole="header" style={styles.sectionTitle}>{section.title}</Text>}
      {section.options.length > 0 && <View style={styles.chips} onLayout={({ nativeEvent }) => {
        const width = Math.floor(nativeEvent.layout.width);
        setGrid(previous => (previous === width ? previous : width));
      }}>
        {section.options.map(option => <View key={option.id} style={{ width: chipWidth }}>
          <Chip kind="choice" stacked selected={value === option.name} label={option.name} icon={option.icon ?? symbolFor(option.name)}
            disabled={disabled} onPress={() => onChange(option.name)} style={styles.fill} />
        </View>)}
      </View>}
    </View>)}
  </View>;
}

const createStyles = (C: BulsaColors) => StyleSheet.create({
  group: { gap: 10 },
  section: { gap: 8 },
  sectionTitle: { color: C.muted, fontSize: 14, lineHeight: 21, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  measure: { position: 'absolute', opacity: 0, left: 0, top: 0 },
  // Same text as a selected Chip label: the widest state.
  chipText: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  // Chips in one row share the tallest chip's height.
  fill: { flexGrow: 1 },
});
