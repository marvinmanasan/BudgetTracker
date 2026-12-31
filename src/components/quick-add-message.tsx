import { useMoneyHidden } from '../hooks/money-privacy';
import { dismissQuickAddNews, undoQuickAdd, useQuickAddNews } from '../hooks/use-quick-add';
import { useAboveTabBar } from '../hooks/use-tab-bar-space';
import { quickAddMessage } from '../lib/quick-adds';
import { UndoMessage } from './undo-message';

const undo = () => void undoQuickAdd();

/** "Jeep ₱13 saved to Cash." with Undo, above the tab bar. It lives beside the tabs, so it stays while they change. */
export function QuickAddMessage() {
  const news = useQuickAddNews(), hidden = useMoneyHidden();
  const bottom = useAboveTabBar();
  const saved = news?.saved;
  const message = saved ? quickAddMessage({ record: saved.record, name: saved.record.note ?? saved.record.category, walletName: saved.walletName, passed: saved.passed }) : news?.error ?? '';
  return <UndoMessage message={message} strong={saved?.warning?.say(hidden)} onDismiss={saved?.warning ? dismissQuickAddNews : undefined} bottom={bottom} onUndo={saved ? undo : undefined} />;
}
