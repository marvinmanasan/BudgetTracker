import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BillRow } from '../components/bill-row';
import { BillSheet } from '../components/bill-sheet';
import { BulsaButton } from '../components/bulsa-button';
import { ReadState, RefreshError, useUI } from '../components/bulsa-form';
import { BulsaScreen } from '../components/bulsa-screen';
import { Chip, Icons } from '../components/bulsa-ui';
import { RealMoney } from '../components/flow-parts';
import { PaydayCard, PaydaySwitch } from '../components/payday-rows';
import { ScreenTop } from '../components/screen-top';
import { CARD_PADDING } from '../constants/shape';
import { useBills } from '../hooks/use-bills';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { useSafeRouter } from '../hooks/use-safe-router';
import type { DueBill } from '../lib/bills';
import { allowNotices, canRemind } from '../services/bill-notices';
import { shortDay } from '../lib/day-names';
import { monthName } from '../lib/display-date';

/** Upcoming bills, new schedules and completed payments. */
export default function BillsScreen() {
  const ui = useUI(), router = useSafeRouter(), { contentWidth } = useResponsive();
  const { view, today, wallets, error, staleError, reload } = useBills();
  // The bill stays in the sheet by its key, so the sheet always shows its newest state.
  const [open, setOpen] = useState<string | null>(null);
  const month = monthName(today.slice(0, 7)).split(' ')[0];
  const picked = open && view ? [...view.upcoming, ...view.done].find(row => row.key === open) : undefined;
  const add = () => router.push('/bill');
  const openBill = (row: DueBill) => {
    // A future schedule outside the payment window is available for edits only.
    if (row.month > today.slice(0, 7) && !view?.before.includes(row)) {
      router.push({ pathname: '/bill', params: { id: row.bill.id } });
    } else setOpen(row.key);
  };
  return <BulsaScreen header={<ScreenTop title="Bills">{!!view?.count && <Chip kind="value" icon={Icons.plus} label="Add bill" onPress={add} />}</ScreenTop>}>
    <RefreshError error={staleError} retry={reload} />
    {!view ? <ReadState loading={!error} error={error} retry={reload} /> : <>
      {!view.count ? <View style={ui.card}>
        <Text style={ui.body}>Add what you pay every month, such as rent, internet or water. Bulsa shows what is still due before sahod.</Text>
        <Text style={ui.caption}>A bill moves no money. Only a payment you confirm does.</Text>
        <BulsaButton title="Add a Bill" onPress={add} />
      </View> : <>
        <View accessible style={[ui.card, styles.total]}>
          <Text style={ui.caption}>{view.sahod ? 'Due before sahod,' : 'Due by'} {shortDay(view.until, today)}</Text>
          <RealMoney centavos={view.beforeCentavos} size={40} lineHeight={46} centsSize={24} centsOpacity={0.8} maxWidth={contentWidth - 2 * CARD_PADDING} />
        </View>
        <View style={styles.section}>
          <Text accessibilityRole="header" style={ui.heading}>Upcoming</Text>
          <View style={[ui.card, styles.list]}>
            {view.upcoming.length ? view.upcoming.map((row, at) => <BillRow key={row.key} first={!at} row={row} wallets={wallets} today={today} onPress={openBill} />)
              : <Text style={[ui.body, styles.none]}>No bills left this month.</Text>}
          </View>
        </View>
      </>}
      {!!view.done.length && <View style={styles.section}>
        <Text accessibilityRole="header" style={ui.heading}>Done in {month}</Text>
        <View style={[ui.card, styles.list]}>{view.done.map((row, at) => <BillRow key={row.key} first={!at} row={row} wallets={wallets} today={today} onPress={() => setOpen(row.key)} />)}</View>
      </View>}
      {!!view.count && canRemind && <NoticeSwitch />}
      {!!view.count && <Text style={ui.caption}>A bill moves no money. Only a payment you confirm does.</Text>}
    </>}
    {picked && <BillSheet key={picked.key} row={picked} onClose={() => setOpen(null)} />}
  </BulsaScreen>;
}

/** Notifications of the phone. Turning it on asks Android for its permission. */
function NoticeSwitch() {
  const ui = useUI(), { preferences: { billNotices = false }, save } = useBulsaTheme();
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState('');
  async function change(on: boolean) {
    if (busy) return;
    setBusy(true); setProblem('');
    if (on && !await allowNotices().catch(() => false)) setProblem('Notifications are off for Bulsa. Turn them on in your phone’s settings, then try again.');
    else if (!await save({ billNotices: on })) setProblem('Could not save. Please try again.');
    setBusy(false);
  }
  return <View style={styles.section}>
    <PaydayCard><PaydaySwitch icon={null} title="Phone reminders" text="About 9 AM, the day before and on the day. No amounts" value={billNotices} onChange={on => void change(on)} /></PaydayCard>
    {!!problem && <Text accessibilityLiveRegion="polite" style={ui.error}>{problem}</Text>}
  </View>;
}

const styles = StyleSheet.create({
  total: { gap: 4 },
  section: { gap: 10 },
  list: { paddingVertical: 3, gap: 0 },
  none: { paddingVertical: 20 },
});
