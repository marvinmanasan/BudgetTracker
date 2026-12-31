import { memo, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { floatShadow } from '../constants/raised';
import { SHAPE } from '../constants/shape';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useCategoryIcons } from '../hooks/use-category-icons';
import { useFitScale } from '../hooks/use-fit';
import { useResponsive } from '../hooks/use-responsive';
import { TAG_SYMBOL } from '../lib/category-icons';
import { shortPesos } from '../lib/quick-adds';
import { withInteractionSound } from '../services/feedback';
import type { QuickAddChip } from '../storage/quick-adds';
import { BulsaSymbol } from './bulsa-symbol';
import { Icons } from './bulsa-ui';
import { RowLine } from './flow-parts';
import { DailyIcons, HueTile, Press, quickAddTile } from './overview-parts';

const MOVE = { duration: 200, easing: Easing.bezier(0.16, 1, 0.3, 1) };
// The paper a held row lies on.
const LIFTED = { stitched: { light: '#F9DDB4', dark: '#54392B' }, denim: { light: '#D3E2F6', dark: '#364868' }, capiz: { light: '#DCEBE7', dark: '#1E2C2A' } };

/** How tall each row is. The rows are placed by hand, so that one can be dragged over the others. */
export function useRowHeights() {
  const { width, fontScale } = useResponsive();
  // Little room: the two buttons go under the name instead of beside it.
  const stacked = width < 360 || fontScale > 1.15;
  const row = Math.ceil(44 * Math.max(1, fontScale) + 20) + (stacked ? 48 : 0);
  // Its button and the room under it.
  const choose = Math.max(48, Math.ceil(24 * fontScale) + 14) + 12;
  return { stacked, row, heightOf: (chip: QuickAddChip | undefined) => row + (chip?.needsCategory ? choose : 0) };
}

type RowProps = {
  chip: QuickAddChip; top: number; /** The lowest top a held row can have. */ lowest: number; place: string; first: boolean; held: boolean; stacked: boolean; height: number; rowHeight: number; disabled: boolean;
  onEdit: (chip: QuickAddChip) => void; onRemove: (chip: QuickAddChip) => void;
  /** The row is held at this top. */
  onHold: (id: string, top: number) => void; onDrop: () => void; onStep: (chip: QuickAddChip, step: 1 | -1) => void;
};

export const QuickAddRow = memo(function QuickAddRow({ chip, top, lowest, place, first, held, stacked, height, rowHeight, disabled, onEdit, onRemove, onHold, onDrop, onStep }: RowProps) {
  const { colors: C, dark, preferences } = useBulsaTheme();
  const { symbolFor } = useCategoryIcons();
  const y = useSharedValue(top), scale = useFitScale();
  const grip = useRef({ finger: 0, top: 0 });
  // A held row follows the finger. The others, and the one let go, slide to their place.
  useEffect(() => { if (!held) y.set(withTiming(top, MOVE)); }, [held, top, y]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  const follow = ({ nativeEvent }: GestureResponderEvent) => {
    const at = Math.max(0, Math.min(lowest, grip.current.top + (nativeEvent.pageY - grip.current.finger) / scale));
    y.set(at);
    onHold(chip.id, at);
  };
  const button = (icon: typeof Icons.trash, label: string, color: string, onPress: () => void) => <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, pressed && styles.pressed]}><BulsaSymbol name={icon} size={20} tintColor={color} accessible={false} /></Pressable>;
  return <Animated.View style={[styles.row, { height }, held && { zIndex: 1, backgroundColor: LIFTED[preferences.themeStyle][dark ? 'dark' : 'light'], boxShadow: floatShadow(C) }, slide]}>
    {!first && !held && <RowLine inset={16} />}
    <View style={[styles.content, stacked && styles.stacked, { height: rowHeight }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${chip.name}`} accessibilityValue={{ text: `${shortPesos(chip.amountCentavos)}, ${chip.needsCategory ? 'No category' : chip.category}` }} accessibilityState={{ disabled }} disabled={disabled}
        onPress={withInteractionSound(() => onEdit(chip), 'open')} style={({ pressed }) => [styles.about, stacked && styles.wide, pressed && styles.pressed]}>
        <HueTile {...quickAddTile(chip.name, chip.category, symbolFor)} />
        <View style={styles.words}>
          <Text numberOfLines={1} style={[styles.name, { color: C.text }]}>{chip.name}</Text>
          {/* Its own text, so a long category is cut before the amount. */}
          <View style={styles.line}>
            <Text numberOfLines={1} style={[styles.detail, styles.shrink, { color: chip.needsCategory ? C.warning : C.muted }]}>{chip.needsCategory ? 'No category' : chip.category}</Text>
            <Text style={[styles.detail, { color: C.muted }]}> · {shortPesos(chip.amountCentavos)}</Text>
          </View>
        </View>
      </Pressable>
      <View style={styles.buttons}>
        {button(Icons.trash, `Remove ${chip.name}`, C.muted, withInteractionSound(() => onRemove(chip), 'delete'))}
        <View accessible accessibilityRole="adjustable" accessibilityLabel={`Move ${chip.name}`} accessibilityValue={{ text: place }} accessibilityState={{ disabled }}
          accessibilityActions={[{ name: 'increment', label: 'Move down' }, { name: 'decrement', label: 'Move up' }]}
          onAccessibilityAction={({ nativeEvent }) => { if (!disabled) onStep(chip, nativeEvent.actionName === 'increment' ? 1 : -1); }}
          onStartShouldSetResponder={() => !disabled} onMoveShouldSetResponder={() => !disabled} onResponderTerminationRequest={() => false}
          // true: the list under it does not scroll while a row is held.
          onResponderGrant={event => { grip.current = { finger: event.nativeEvent.pageY, top }; follow(event); return true; }}
          onResponderMove={follow} onResponderRelease={onDrop} onResponderTerminate={onDrop} style={[styles.button, styles.grip]}>
          <BulsaSymbol name={DailyIcons.drag} size={20} tintColor={C.muted} accessible={false} />
        </View>
      </View>
    </View>
    {chip.needsCategory && <View style={[styles.choose, stacked && styles.chooseWide]}><Press accessibilityRole="button" accessibilityLabel={`Choose category for ${chip.name}`} accessibilityState={{ disabled }} disabled={disabled} onPress={withInteractionSound(() => onEdit(chip), 'open')} style={[styles.chooseButton, { borderColor: C.outline }]}>
      <BulsaSymbol name={TAG_SYMBOL} size={20} tintColor={C.accent} accessible={false} />
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.chooseText, { color: C.accent }]}>Choose category</Text>
    </Press></View>}
  </Animated.View>;
});

const styles = StyleSheet.create({
  row: { position: 'absolute', left: 0, right: 0, top: 0, borderRadius: SHAPE.card },
  content: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 16 },
  stacked: { flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'center', gap: 0 },
  about: { flex: 1, minWidth: 0, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
  wide: { width: '100%', paddingRight: 16, paddingTop: 8 },
  words: { flex: 1, minWidth: 0 },
  name: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  detail: { fontSize: 14, lineHeight: 20 },
  line: { flexDirection: 'row' },
  shrink: { flexShrink: 1 },
  buttons: { flexDirection: 'row' },
  button: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  grip: { marginRight: -3 },
  pressed: { opacity: 0.6 },
  choose: { paddingLeft: 68, paddingRight: 16 },
  chooseWide: { paddingLeft: 16 },
  chooseButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 15, paddingVertical: 6, borderRadius: SHAPE.pill, borderWidth: 1, borderStyle: 'dashed' },
  chooseText: { flexShrink: 1, fontSize: 16, lineHeight: 24, fontWeight: '600' },
});
