import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMoneyHidden } from '../hooks/money-privacy';
import { dismissQuickAddNews, undoQuickAdd, useQuickAddNews } from '../hooks/use-quick-add';
import { useResponsive } from '../hooks/use-responsive';
import { quickAddMessage } from '../lib/quick-adds';
import { UndoBar } from './undo-notice';

/** "Jeep ₱13 saved to Cash." with Undo, above the tab bar. It lives beside the tabs, so it stays while they change. */
export function QuickAddMessage() {
  const news = useQuickAddNews(), hidden = useMoneyHidden();
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useResponsive();
  if (!news) return null;
  // As the tab bar decides: one row of tabs, or two with large text.
  const oneRow = (width - insets.left - insets.right - 16) / 4 >= Math.max(48, 58 * fontScale + 12);
  const bar = insets.bottom + (oneRow ? 56 + 16 * fontScale : 12 + 2 * Math.max(52, 28 + 16 * fontScale));
  const { saved, error } = news;
  const message = saved ? quickAddMessage({ record: saved.record, name: saved.record.note ?? saved.record.category, walletName: saved.walletName, hidden, passed: saved.passed }) : error;
  return <View pointerEvents="box-none" style={[styles.place, { bottom: bar + 12 }]}>
    <View style={styles.message}><UndoBar message={message} busy={false} onUndo={saved ? () => void undoQuickAdd() : undefined} onDismiss={dismissQuickAddNews} /></View>
  </View>;
}

const styles = StyleSheet.create({
  place: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  message: { width: '100%', maxWidth: 552 },
});
