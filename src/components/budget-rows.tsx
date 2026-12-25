import { StyleSheet, Text, View } from 'react-native';
import { displayText } from '../constants/type';
import { HIDDEN_AMOUNT, HIDDEN_LABEL, useMoneyHidden } from '../hooks/money-privacy';
import { useBills } from '../hooks/use-bills';
import { useBulsaLook, useBulsaTheme } from '../hooks/use-bulsa-theme';
import { perDayPesos, usePayday, type PaydayView } from '../hooks/use-payday';
import { useSafeRouter } from '../hooks/use-safe-router';
import { useSavings } from '../hooks/use-savings';
import { shortPesos } from '../lib/alkansya';
import type { BillsView } from '../lib/bills';
import { monthDay } from '../lib/day-names';
import { NO_WARNINGS } from '../lib/limit-warnings';
import { alkansyaLine } from '../lib/overview';
import { ReadState } from './bulsa-form';
import { DoorRow, ManageCard, ManageIcons, ManageRow } from './manage-row';
import { DailyIcons } from './overview-parts';

// Parts of Budgets that used to be on Overview. Each reads its own records, so one that changes redraws alone.

/** What the Until sahod card says. low: the day's amount is under the chosen one and its warning is on. */
export function sahodLine({ until, waiting }: PaydayView): { title: string; text: string; low: boolean } {
  const { days, payday, state, countText, showFirst } = until;
  if (waiting) return { title: 'Sahod today', text: 'Add it to fill the days ahead', low: false };
  if (state === 'past' || days === null || !payday) return { title: 'Until sahod', text: countText, low: false };
  const count = `${days} ${days === 1 ? 'day' : 'days'}`;
  return showFirst ? { title: `${count} until sahod`, text: 'Petsa de peligro', low: true } : { title: 'Until sahod', text: `${count} · ${monthDay(payday, true)}`, low: false };
}

/** Under the limit it belongs to. It turns red on a low day. */
export function SahodCard() {
  const router = useSafeRouter(), { colors: C } = useBulsaLook(), hidden = useMoneyHidden();
  const { plan, loaded, view } = usePayday();
  if (!loaded || (plan && !view)) return null;
  const line = view ? sahodLine(view) : { title: 'Until sahod', text: 'Set your payday', low: false };
  const centavos = view && !view.waiting && view.until.state !== 'past' ? view.until.perDayCentavos : null;
  const amount = centavos === null ? '' : hidden ? HIDDEN_AMOUNT : perDayPesos(centavos);
  return <ManageCard>
    <DoorRow icon={{ ...DailyIcons.payday, hue: line.low ? 'red' : 'orange' }} title={line.title} text={line.text} warning={line.low}
      spoken={[line.title, line.text, amount && `${hidden ? HIDDEN_LABEL : amount} a day`].filter(Boolean).join(', ')}
      onPress={() => router.push(!view || view.until.state === 'past' ? '/payday-setup' : '/payday')}>
      {!!amount && <View style={styles.day}>
        <Text style={[styles.amount, displayText(C, 16, 24), { color: line.low ? C.warning : C.text }]}>{amount}</Text>
        <Text style={[styles.unit, { color: C.muted }]}>a day</Text>
      </View>}
    </DoorRow>
  </ManageCard>;
}

export function billsValue(view: BillsView, hidden: boolean): { value: string; warning: boolean } {
  const { count, overdue, before, beforeCentavos, done } = view;
  if (!count) return { value: 'Add one', warning: false };
  if (overdue.length) return { value: `${overdue.length} overdue`, warning: true };
  if (before.length) return { value: `${hidden ? HIDDEN_AMOUNT : shortPesos(beforeCentavos)} due`, warning: false };
  return { value: done.length ? 'All paid' : 'None due', warning: false };
}

export function BillsManageRow() {
  const router = useSafeRouter(), hidden = useMoneyHidden(), { view } = useBills();
  return <ManageRow icon={ManageIcons.bills} title="Bills" {...(view ? billsValue(view, hidden) : { value: '' })} onPress={() => router.push('/bills')} />;
}

export function WarningsManageRow() {
  const router = useSafeRouter(), { limitWarnings: on = NO_WARNINGS } = useBulsaTheme().preferences;
  const value = [on.at80 && '80%', on.at90 && '90%'].filter(Boolean).join(' and ');
  return <ManageRow icon={ManageIcons.warnings} title="Early warnings" value={value || 'Off'} onPress={() => router.push('/limit-warnings')} />;
}

export function AlkansyaManageRow() {
  const router = useSafeRouter(), { data, loading, error, reload } = useSavings();
  if (error || !data) return <ReadState loading={loading} error={error} retry={() => void reload()} />;
  return <ManageRow icon={ManageIcons.savings} title="Alkansya" value={alkansyaLine(data)} onPress={() => router.push(data.goals.length ? '/savings' : '/savings-goal')} />;
}

const styles = StyleSheet.create({
  day: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  amount: { fontVariant: ['tabular-nums', 'lining-nums'] },
  unit: { fontSize: 14, lineHeight: 20 },
});
