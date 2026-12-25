import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useMoneyHidden } from '../hooks/money-privacy';
import { keepBills, useBills } from '../hooks/use-bills';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useCategoryIcons } from '../hooks/use-category-icons';
import { useSafeRouter } from '../hooks/use-safe-router';
import { buttonShadow } from '../constants/raised';
import { Motion } from '../constants/motion';
import { dueLine, linkChoices, moveDates, type DueBill } from '../lib/bills';
import type { SymbolName } from '../lib/category-icons';
import { monthDay, shortDay } from '../lib/day-names';
import { monthName } from '../lib/display-date';
import { formatCentavos } from '../lib/money';
import { ordinal } from '../lib/pocket-finds';
import { feedback, withInteractionSound } from '../services/feedback';
import { linkBill, moveBill, restoreBillMonth, skipBill } from '../storage/bills';
import type { Bills } from '../types/bill';
import { billLine } from './bill-row';
import { useUI } from './bulsa-form';
import { BulsaButton } from './bulsa-button';
import { BulsaSymbol } from './bulsa-symbol';
import { Chip, Icons } from './bulsa-ui';
import { CenteredPopup } from './centered-popup';
import { MoneyText } from './money-text';
import { RowLine } from './flow-parts';
import { categoryHue, HueTile, useAmountFont } from './overview-parts';
import { showSavedMessage } from './saved-toast';

const sym = (ios: string, android: string): SymbolName => ({ ios, android, web: android });
const OPTIONS = { link: sym('link', 'link'), date: sym('calendar', 'event'), skip: sym('forward.end', 'skip_next'), back: sym('arrow.uturn.backward', 'undo'), record: Icons.list };

function Option({ icon, title, text, first = false, disabled, onPress }: { icon: SymbolName; title: string; text: string; first?: boolean; disabled: boolean; onPress: () => void }) {
  const { colors: C } = useBulsaLook();
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityHint={text} disabled={disabled} onPress={withInteractionSound(onPress, 'open')} style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
    {!first && <View style={[styles.optionLine, { backgroundColor: C.track }]} />}
    <BulsaSymbol name={icon} size={24} tintColor={C.accent} accessible={false} />
    <View style={styles.words}>
      <Text style={[styles.title, { color: C.text }]}>{title}</Text>
      <Text style={[styles.sub, { color: C.muted }]}>{text}</Text>
    </View>
    <BulsaSymbol name={Icons.chevron} size={20} tintColor={C.muted} accessible={false} style={styles.chevron} />
  </Pressable>;
}

/** What can be done with one bill of one month. Only Record Payment moves money, on the expense form. */
export function BillSheet({ row, real = false, onClose }: { row: DueBill; /** Shows the amounts although Overview hides money. */ real?: boolean; onClose: () => void }) {
  const ui = useUI(), router = useSafeRouter(), { colors: C } = useBulsaLook(), font = useAmountFont(), { symbolFor } = useCategoryIcons();
  const { width } = useWindowDimensions(), switched = useMoneyHidden(), hidden = switched && !real;
  const { today, saved, transactions, plan, wallets } = useBills();
  const [step, setStep] = useState<'menu' | 'link' | 'date'>('menu'), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const { bill, month, payment } = row, key = { billId: bill.id, month }, name = bill.name, done = row.state !== 'due';
  const choices = useMemo(() => step === 'link' && saved && transactions ? linkChoices(row, saved.months, transactions, today) : [], [step, row, saved, transactions, today]);
  const go = (route: Parameters<typeof router.push>[0]) => { onClose(); router.push(route); };

  async function change(work: () => Promise<Bills>, message: string) {
    if (busy) return;
    const before = saved?.months.find(item => item.billId === bill.id && item.month === month) ?? null;
    setBusy(true); setError('');
    try {
      if (!await keepBills(work)) return;
      onClose();
      showSavedMessage(message, { undo: () => { void keepBills(() => restoreBillMonth(key, before)).catch(() => { feedback('error'); showSavedMessage('Could not undo. Try again from Bills.'); }); } });
    } catch (cause) { feedback('error'); setError(cause instanceof Error ? cause.message : 'Could not save. Please try again.'); }
    finally { setBusy(false); }
  }
  const dueAgain = () => void change(() => restoreBillMonth(key, null), `${name} is due again.`);
  const problem = !!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>;
  const back = <BulsaButton secondary sound="close" title="Go Back" disabled={busy} onPress={() => { setStep('menu'); setError(''); }} />;

  if (step === 'link') return <CenteredPopup plain stepKey="link" busy={busy} onClose={() => setStep('menu')} footer={back}>
    <Text accessibilityRole="header" style={ui.heading}>Which expense paid {name}?</Text>
    <Text style={ui.caption}>{choices.length ? 'Your balance does not change again.' : 'No expense fits yet. Use Record Payment to add it.'}</Text>
    {!!choices.length && <View>{choices.map((record, at) => {
      const wallet = wallets.find(item => item.id === record.walletId)?.name, text = [monthDay(record.date, true), wallet, record.note].filter(Boolean).join(' · ');
      return <Pressable key={record.id} accessibilityRole="button" accessibilityLabel={`${record.category}. ${text}. ${hidden ? 'Amount hidden' : formatCentavos(record.amountCentavos)}`} disabled={busy}
        onPress={withInteractionSound(() => void change(() => linkBill(key, record.id), `${name} is marked paid.`), 'selection')} style={({ pressed }) => [styles.choice, pressed && styles.pressed]}>
        {at > 0 && <RowLine />}
        <HueTile icon={symbolFor(record.category)} hue={categoryHue(record.category)} />
        <View style={styles.words}>
          <Text style={[styles.title, { color: C.text }]}>{record.category}</Text>
          <Text numberOfLines={2} style={[styles.sub, { color: C.muted }]}>{text}</Text>
        </View>
        <MoneyText centavos={record.amountCentavos} hidden={hidden} font={font} color={C.text} shift={C.font === 'FamiljenGrotesk' ? -1 : 0} />
      </Pressable>;
    })}</View>}
    {problem}
  </CenteredPopup>;

  if (step === 'date') return <CenteredPopup plain stepKey="date" busy={busy} onClose={() => setStep('menu')} footer={back}>
    <Text accessibilityRole="header" style={ui.heading}>Move {name} to</Text>
    <View style={styles.dates}>{moveDates(row, plan, today).map(date => <Pressable key={date} accessibilityRole="button" disabled={busy}
      onPress={withInteractionSound(() => void change(() => moveBill(key, date), `${name} moved to ${shortDay(date, today)}.`), 'selection')}
      style={({ pressed }) => [styles.date, { backgroundColor: C.button, boxShadow: buttonShadow(C) }, pressed && Motion.pressWide.look]}>
      <Text style={[styles.title, { color: C.text, textAlign: 'center' }]}>{shortDay(date, today)}</Text>
    </Pressable>)}</View>
    <Text style={ui.caption}>Next month goes back to the {ordinal(bill.dueDay)}.</Text>
    {problem}
  </CenteredPopup>;

  return <CenteredPopup plain dismissOnBackdropPress busy={busy} onClose={onClose}>
    <View style={styles.top}>
      <View style={styles.words}>
        <Text accessibilityRole="header" style={ui.heading}>{name}</Text>
        <Text style={ui.caption}>{done ? billLine(row, wallets, today) : dueLine(row, today)}</Text>
      </View>
      <Chip kind="value" icon={Icons.edit} label="Edit" accessibilityLabel={`Edit ${name}`} disabled={busy} onPress={() => go({ pathname: '/bill', params: { id: bill.id } })} />
    </View>
    <MoneyText centavos={row.state === 'skipped' ? 0 : payment?.amountCentavos ?? bill.amountCentavos} hidden={hidden} font={font} color={C.text} size={36} lineHeight={40} centsSize={24} centsOpacity={0.8} maxWidth={Math.min(520, width - 32) - 42} />
    {!done && <BulsaButton title="Record Payment" disabled={busy} onPress={() => go({ pathname: '/entry', params: { type: 'expense', bill: bill.id, month } })} />}
    <View style={styles.options}>
      {!done ? <>
        <Option first icon={OPTIONS.link} title="I already recorded it" text="Pick the expense, so it counts once" disabled={busy} onPress={() => setStep('link')} />
        <Option icon={OPTIONS.date} title="Move this date" text="Only for this month" disabled={busy} onPress={() => setStep('date')} />
        <Option icon={OPTIONS.skip} title="Skip this month" text="No money moves" disabled={busy} onPress={() => void change(() => skipBill(key), `${name} skipped for ${monthName(month).split(' ')[0]}.`)} />
      </> : payment ? <>
        <Option first icon={OPTIONS.record} title="See the expense" text="Edit or delete it there" disabled={busy} onPress={() => go({ pathname: '/activity-record', params: { record: `transaction-${payment.id}` } })} />
        <Option icon={OPTIONS.back} title="It was not this expense" text="The bill is due again, and the expense stays" disabled={busy} onPress={dueAgain} />
      </> : <Option first icon={OPTIONS.back} title="Bring it back" text="The bill is due again" disabled={busy} onPress={dueAgain} />}
    </View>
    {problem}
    <BulsaButton secondary sound="close" title="Close" disabled={busy} onPress={onClose} />
  </CenteredPopup>;
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  words: { flex: 1, minWidth: 0 },
  title: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  sub: { fontSize: 14, lineHeight: 20 },
  pressed: { opacity: 0.7 },
  options: { marginVertical: -8 },
  option: { minHeight: 64, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 },
  // The line starts under the words, after the 24 px picture.
  optionLine: { position: 'absolute', top: 0, left: 36, right: 0, height: 1 },
  chevron: { marginRight: -7 },
  choice: { minHeight: 72, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  dates: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  date: { flexGrow: 1, flexBasis: '45%', minHeight: 52, paddingHorizontal: 8, paddingVertical: 10, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
