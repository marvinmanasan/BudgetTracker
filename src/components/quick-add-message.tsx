import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMoneyHidden } from '../hooks/money-privacy';
import { dismissQuickAddNews, undoQuickAdd, useQuickAddNews } from '../hooks/use-quick-add';
import { useResponsive } from '../hooks/use-responsive';
import { quickAddMessage } from '../lib/quick-adds';
import { UndoMessage } from './undo-message';

const undo = () => void undoQuickAdd();

/** "Jeep ₱13 saved to Cash." with Undo, above the tab bar. It lives beside the tabs, so it stays while they change. */
export function QuickAddMessage() {
  const news = useQuickAddNews(), hidden = useMoneyHidden();
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useResponsive();
  // As the tab bar decides: one row of tabs, or two with large text.
  const oneRow = (width - insets.left - insets.right - 16) / 4 >= Math.max(48, 58 * fontScale + 12);
  const bar = insets.bottom + (oneRow ? 52 + 16 * fontScale : 12 + 2 * Math.max(52, 28 + 16 * fontScale));
  const saved = news?.saved;
  const message = saved ? quickAddMessage({ record: saved.record, name: saved.record.note ?? saved.record.category, walletName: saved.walletName, hidden, passed: saved.passed }) : news?.error ?? '';
  return <UndoMessage message={message} strong={saved?.warning?.say(hidden)} onDismiss={saved?.warning ? dismissQuickAddNews : undefined} bottom={bar + 12} onUndo={saved ? undo : undefined} />;
}
