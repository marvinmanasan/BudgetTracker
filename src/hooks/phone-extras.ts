import { useEffect } from 'react';
import { billNotices } from '../lib/bill-notices';
import { shortPesos } from '../lib/quick-adds';
import { setBillNotices } from '../services/bill-notices';
import { showWidgetChips, showWidgetMessage } from '../services/widget';
import { quickAddsResource } from './daily-store';
import { useSharedResource } from './shared-data';
import { useBills } from './use-bills';
import { useBulsaTheme } from './use-bulsa-theme';

/** Keeps what lives outside Bulsa up to date: the home screen widget and the bill reminders of the phone. */
export function PhoneExtras() {
  const { colors: C, preferences: { appLock, billNotices: wanted } } = useBulsaTheme();
  const { data: chips } = useSharedResource(quickAddsResource), { saved, transactions, today } = useBills();
  useEffect(() => {
    if (!chips) return;
    void showWidgetChips(chips.map(({ id, name, amountCentavos, confirmed, needsCategory }) => ({ id, name, price: shortPesos(amountCentavos), open: appLock || !confirmed || needsCategory })),
      { page: C.background, face: C.surface, text: C.text, muted: C.muted, accent: C.accent });
  }, [chips, appLock, C]);
  // Seen in Bulsa, so the line on the widget is not needed any more.
  useEffect(() => { void showWidgetMessage(''); }, []);
  useEffect(() => {
    if (!wanted) void setBillNotices([]);
    else if (saved && transactions) void setBillNotices(billNotices(saved, transactions, today, appLock));
  }, [wanted, saved, transactions, today, appLock]);
  return null;
}
