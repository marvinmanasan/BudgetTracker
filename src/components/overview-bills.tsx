import { memo, useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useMoneyHidden } from '../hooks/money-privacy';
import { useBills } from '../hooks/use-bills';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useSafeRouter } from '../hooks/use-safe-router';
import type { DueBill } from '../lib/bills';
import { monthDay } from '../lib/day-names';
import { withInteractionSound } from '../services/feedback';
import { BillRow } from './bill-row';
import { BillSheet } from './bill-sheet';
import { MoneyText } from './money-text';
import { cardLook, EndLink, SectionTop, useAmountFont } from './overview-parts';

// More would push the records down. "All bills" has the rest.
const SHOWN = 3;

/** What is still due before sahod. Nothing until the first bill is added. */
export const OverviewBills = memo(function OverviewBills() {
  const router = useSafeRouter(), { colors: C } = useBulsaLook(), font = useAmountFont(), hidden = useMoneyHidden();
  const { view, today, wallets } = useBills();
  // By its key, so the sheet always shows the bill's newest state.
  const [open, setOpen] = useState<string | null>(null);
  const pick = useCallback((row: DueBill) => setOpen(row.key), []);
  if (!view?.count) return null;
  const { overview, before, sahod, until } = view, rows = overview.slice(0, SHOWN), more = overview.length - rows.length;
  const picked = open ? [...view.upcoming, ...view.done, ...overview].find(row => row.key === open) : undefined;
  const when = `${sahod ? 'before sahod' : 'by'}${sahod ? ',' : ''} ${monthDay(until, true)}`, openAll = () => router.push('/bills');
  return <View style={styles.section}>
    <SectionTop title="Upcoming bills"><EndLink title="All bills" onPress={openAll} /></SectionTop>
    <View style={[cardLook(C), styles.card]}>
      <View accessible style={styles.total}>
        <Text style={[styles.when, { color: C.muted }]}>{before.length ? when[0].toUpperCase() + when.slice(1) : `Nothing due ${when}`}</Text>
        {!!before.length && <MoneyText centavos={view.beforeCentavos} hidden={hidden} font={font} color={C.text} shift={C.font === 'FamiljenGrotesk' ? -1 : 0} />}
      </View>
      {rows.map((row, at) => <BillRow key={row.key} first={false} line={at ? 'text' : 'full'} row={row} wallets={wallets} today={today} onPress={pick} />)}
      {more > 0 && <Pressable accessibilityRole="button" onPress={withInteractionSound(openAll, 'open')} style={({ pressed }) => [styles.more, { borderColor: C.track }, pressed && styles.pressed]}>
        <Text style={[styles.moreText, { color: C.accent }]}>{more} more {more === 1 ? 'bill' : 'bills'}</Text>
      </Pressable>}
    </View>
    {picked && <BillSheet key={picked.key} row={picked} onClose={() => setOpen(null)} />}
  </View>;
});

const styles = StyleSheet.create({
  section: { gap: 16, marginTop: 8 },
  card: { paddingHorizontal: 16 },
  total: { minHeight: 48, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', justifyContent: 'space-between', columnGap: 12 },
  when: { fontSize: 14, lineHeight: 20 },
  more: { minHeight: 48, justifyContent: 'center', borderTopWidth: 1 },
  moreText: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  pressed: { opacity: 0.7 },
});
