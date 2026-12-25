import { usePathname } from 'expo-router';
import { View } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMoneyHidden } from '../hooks/money-privacy';
import { dismissSavingsUndo, undoSavings, useSavingsTaps } from '../hooks/savings-undo';
import { UndoBar } from './undo-notice';

const SAVINGS_SCREENS = ['/savings', '/savings-goal', '/record-savings'];

// "₱500 saved to Emergency fund." with Undo. Hosted once in the root layout, above every screen, so
// it stays while the user changes screens.
export function SavingsUndoHost() {
  const { undo, undoing, undoError } = useSavingsTaps();
  const path = usePathname();
  const hidden = useMoneyHidden();
  const insets = useSafeAreaInsets();
  // Real amounts on the savings screens only; elsewhere the message follows the hide switch.
  const text = undo && (hidden && !SAVINGS_SCREENS.includes(path) ? undo.quietMessage : undo.message);
  // Savings has no pinned button. On the other screens the bar stays above the tabs and the pinned buttons.
  return <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + (path === '/savings' ? 16 : 96), alignItems: 'center' }}>
    {undo && <Animated.View key={undo.record.id} entering={FadeInDown.duration(180)} exiting={FadeOut.duration(140)} style={{ width: '100%', maxWidth: 552 }}>
      <UndoBar message={text!} error={undoError} busy={undoing} onUndo={() => { void undoSavings(); }} onDismiss={dismissSavingsUndo} />
    </Animated.View>}
  </View>;
}
