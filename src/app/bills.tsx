import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BillRow } from '../components/bill-row';
import { BillSheet } from '../components/bill-sheet';
import { BulsaButton } from '../components/bulsa-button';
import { BackButton, ReadState, RefreshError, useUI } from '../components/bulsa-form';
import { BulsaScreen } from '../components/bulsa-screen';
import { Chip } from '../components/bulsa-ui';
import { RealMoney } from '../components/flow-parts';
import { useBills } from '../hooks/use-bills';
import { useResponsive } from '../hooks/use-responsive';
import { useSafeRouter } from '../hooks/use-safe-router';
import type { BillsView, DueBill } from '../lib/bills';
import { shortDay } from '../lib/day-names';
import { monthName } from '../lib/display-date';

const dueCount = (view: BillsView, today: string) => {
  const count = view.before.length, date = shortDay(view.until, today);
  if (!count) return view.sahod ? `Nothing due before ${date}` : `Nothing due by ${date}`;
  return `${count} ${count === 1 ? 'bill' : 'bills'} due ${view.sahod ? 'before' : 'by'} ${date}`;
};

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
  return <BulsaScreen header={<BackButton />}>
    <View style={styles.head}>
      <Text accessibilityRole="header" style={ui.title}>Bills</Text>
      {!!view?.count && <Chip kind="add" label="Add bill" onPress={add} />}
    </View>
    <RefreshError error={staleError} retry={reload} />
    {!view ? <ReadState loading={!error} error={error} retry={reload} /> : <>
      {!view.count ? <View style={ui.card}>
        <Text style={ui.body}>Add what you pay every month, such as rent, internet or water. Bulsa shows what is still due before sahod.</Text>
        <Text style={ui.caption}>A bill moves no money. Only a payment you confirm does.</Text>
        <BulsaButton title="Add a Bill" onPress={add} />
      </View> : <>
        <View accessible style={[ui.card, styles.total]}>
          <Text style={ui.caption}>{view.sahod ? 'Still to pay before sahod' : `Still to pay in ${month}`}</Text>
          <RealMoney centavos={view.beforeCentavos} size={36} lineHeight={40} centsSize={24} centsOpacity={0.8} maxWidth={contentWidth - 32} />
          <Text style={ui.caption}>{dueCount(view, today)}</Text>
        </View>
        <View style={styles.section}>
          <Text accessibilityRole="header" style={ui.heading}>Upcoming</Text>
          <View style={[ui.card, styles.list]}>
            {view.upcoming.length ? view.upcoming.map((row, at) => <BillRow key={row.key} real first={!at} row={row} wallets={wallets} today={today} onPress={openBill} />)
              : <Text style={[ui.body, styles.none]}>No bills left this month.</Text>}
          </View>
        </View>
      </>}
      {!!view.done.length && <View style={styles.section}>
        <Text accessibilityRole="header" style={ui.heading}>Done in {month}</Text>
        <View style={[ui.card, styles.list]}>{view.done.map((row, at) => <BillRow key={row.key} real first={!at} row={row} wallets={wallets} today={today} onPress={() => setOpen(row.key)} />)}</View>
      </View>}
    </>}
    {picked && <BillSheet key={picked.key} real row={picked} onClose={() => setOpen(null)} />}
  </BulsaScreen>;
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  total: { gap: 4 },
  section: { gap: 16, marginTop: 8 },
  list: { paddingVertical: 0, gap: 0 },
  none: { paddingVertical: 20 },
});
