import { Pressable, StyleSheet, Text, View } from 'react-native';
import { HIDDEN_LABEL, useMoneyHidden } from '../hooks/money-privacy';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useCategoryIcons } from '../hooks/use-category-icons';
import { useResponsive } from '../hooks/use-responsive';
import { billPicture, billStandsOut, dueText, type DueBill } from '../lib/bills';
import { monthDay } from '../lib/day-names';
import { formatCentavos } from '../lib/money';
import type { Bill } from '../types/bill';
import type { Wallet } from '../types/wallet';
import { withInteractionSound } from '../services/feedback';
import { BulsaSymbol } from './bulsa-symbol';
import { Icons } from './bulsa-ui';
import { MoneyText } from './money-text';
import { RowLine } from './flow-parts';
import { categoryHue, HueTile, useAmountFont } from './overview-parts';

/** The picture of a bill, from its name or else its category. */
export function BillTile({ bill }: { bill: Pick<Bill, 'name' | 'category'> }) {
  const { symbolFor } = useCategoryIcons();
  const icon = billPicture(bill.name, bill.category, symbolFor, categoryHue);
  return <HueTile icon={icon} hue={icon.hue} />;
}

/** "Tomorrow · GCash", or how a month was done. */
export function billLine(row: DueBill, wallets: readonly Pick<Wallet, 'id' | 'name'>[], today: string): string {
  if (row.state === 'skipped') return 'Skipped this month';
  if (row.state === 'linked') return 'Linked to an expense';
  const wallet = wallets.find(item => item.id === (row.payment ? row.payment.walletId : row.bill.walletId))?.name;
  return [row.payment ? `Paid ${monthDay(row.payment.date, true)}` : dueText(row.dueDate, today), wallet].filter(Boolean).join(' · ');
}

/** One bill of a month. real: the amount shows even while Overview hides money, as everywhere in Budgets. */
export function BillRow({ row, wallets, today, first = false, line = 'text', real = false, onPress }: {
  row: DueBill; wallets: readonly Pick<Wallet, 'id' | 'name'>[]; today: string; first?: boolean; /** full: the line over the row goes from side to side. */ line?: 'text' | 'full'; real?: boolean; onPress: (row: DueBill) => void;
}) {
  const { colors: C } = useBulsaLook(), font = useAmountFont(), { fontScale } = useResponsive(), switched = useMoneyHidden();
  const done = row.state !== 'due', centavos = row.state === 'skipped' ? 0 : row.payment?.amountCentavos ?? row.bill.amountCentavos;
  const hidden = switched && !real, text = billLine(row, wallets, today), late = !done && billStandsOut(row, today);
  return <Pressable accessibilityRole="button" accessibilityLabel={`${row.bill.name}. ${text}. ${hidden ? HIDDEN_LABEL : formatCentavos(centavos)}`} onPress={withInteractionSound(() => onPress(row), 'open')}
    style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
    <BillTile bill={row.bill} />
    {!first && (line === 'full' ? <View style={[styles.line, { backgroundColor: C.track }]} /> : <RowLine />)}
    <View style={[styles.words, fontScale > 1.3 && styles.stacked]}>
      <View style={fontScale > 1.3 ? null : styles.text}>
        <Text style={[styles.title, { color: C.text }]}>{row.bill.name}</Text>
        <Text style={[styles.sub, { color: late ? C.warning : C.muted }]}>{text}</Text>
      </View>
      <View style={styles.amount}>
        <MoneyText centavos={centavos} hidden={hidden} font={font} color={C.text} shift={C.font === 'FamiljenGrotesk' ? -1 : 0} />
        {done && <BulsaSymbol filled name={Icons.select} size={20} tintColor={C.income} accessible={false} />}
      </View>
    </View>
    {!done && <BulsaSymbol name={Icons.chevron} size={20} tintColor={C.muted} accessible={false} style={styles.chevron} />}
  </Pressable>;
}

const styles = StyleSheet.create({
  row: { minHeight: 72, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  pressed: { opacity: 0.7 },
  line: { position: 'absolute', top: 0, left: 0, right: 0, height: 1 },
  words: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  // Large text: the amount goes under the words.
  stacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 2 },
  text: { flex: 1, minWidth: 0 },
  title: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  sub: { fontSize: 14, lineHeight: 20 },
  amount: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chevron: { marginRight: -7 },
});
