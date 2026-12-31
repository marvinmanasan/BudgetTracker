import { memo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useBills } from '../hooks/use-bills';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useSafeRouter } from '../hooks/use-safe-router';
import { billReminder } from '../lib/bills';
import { formatCentavos } from '../lib/money';
import { interactionSound } from '../services/feedback';
import { BillTile } from './bill-row';
import { BillSheet } from './bill-sheet';
import { BulsaSymbol } from './bulsa-symbol';
import { Icons } from './bulsa-ui';
import { ManageIcons } from './manage-row';
import { cardLook, HueTile, Press } from './overview-parts';

/** One line, only while a bill is late or close. Budgets has them all. */
export const BillReminder = memo(function BillReminder() {
  const router = useSafeRouter(), { colors: C } = useBulsaLook(), { view, today } = useBills();
  // By its key, so the sheet always shows the bill's newest state.
  const [open, setOpen] = useState<string | null>(null);
  if (!view) return null;
  const found = billReminder(view, today), one = found?.rows.length === 1 ? found.rows[0] : null;
  // A bill that was just paid leaves the reminder, but its open sheet stays.
  const picked = open ? [...view.upcoming, ...view.done, ...view.overview].find(row => row.key === open) : undefined;
  if (!found && !picked) return null;
  const amount = found && formatCentavos(found.centavos);
  return <View>
    {found && <Press accessibilityRole="button" accessibilityLabel={`${found.title}, ${amount}`} accessibilityHint={one ? undefined : 'Opens Bills'}
      onPress={() => { interactionSound('open'); if (one) setOpen(one.key); else router.push('/bills'); }} style={[cardLook(C), styles.card]}>
      {one ? <BillTile bill={one.bill} /> : <HueTile icon={ManageIcons.bills} hue="gold" />}
      <View style={styles.words}>
        <Text style={[styles.title, { color: found.late ? C.warning : C.text }]}>{found.title}</Text>
        <Text style={[styles.amount, { color: C.muted }]}>{amount}</Text>
      </View>
      <BulsaSymbol name={Icons.chevron} size={20} tintColor={C.muted} accessible={false} style={styles.chevron} />
    </Press>}
    {picked && <BillSheet key={picked.key} row={picked} onClose={() => setOpen(null)} />}
  </View>;
});

const styles = StyleSheet.create({
  // Round at both ends.
  card: { minHeight: 56, borderRadius: 28, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 8, paddingRight: 16, paddingVertical: 6 },
  words: { flex: 1, minWidth: 0 },
  title: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  amount: { fontSize: 14, lineHeight: 20, fontVariant: ['tabular-nums', 'lining-nums'] },
  chevron: { marginRight: -7 },
});
