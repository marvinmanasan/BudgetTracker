import { useBills } from '../hooks/use-bills';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { perDayPesos, usePayday, type PaydayView } from '../hooks/use-payday';
import { useSafeRouter } from '../hooks/use-safe-router';
import { useSavings } from '../hooks/use-savings';
import { shortPesos } from '../lib/alkansya';
import type { BillsView } from '../lib/bills';
import { NO_WARNINGS } from '../lib/limit-warnings';
import { alkansyaLine } from '../lib/overview';
import { FeatureTile, ManageIcons, ManageRow } from './manage-row';
import { DailyIcons } from './overview-parts';

// The tiles of Budgets. Each reads its own records, so one that changes redraws alone.

/** What the Until sahod tile says. low: the day's amount is under the chosen one and its warning is on. */
export function sahodLine({ until, waiting }: PaydayView): { value: string; low: boolean } {
  const { days, payday, state, countText, showFirst, perDayCentavos } = until;
  if (waiting) return { value: 'Sahod today. Add it', low: false };
  if (state === 'past' || days === null || !payday) return { value: countText, low: false };
  const count = showFirst ? 'Petsa de peligro' : `${days} ${days === 1 ? 'day' : 'days'}`, amount = perDayCentavos === null ? '' : `${perDayPesos(perDayCentavos)} a day`;
  return { value: showFirst && amount ? `${count}, ${amount}` : amount || count, low: showFirst };
}

/** It turns red on a low day. */
export function SahodTile() {
  const router = useSafeRouter(), { plan, loaded, view } = usePayday();
  const line = view ? sahodLine(view) : { value: loaded && !plan ? 'Set your payday' : '', low: false };
  return <FeatureTile icon={{ ...DailyIcons.payday, hue: line.low ? 'red' : 'orange' }} title="Until sahod" value={line.value} warning={line.low}
    onPress={() => router.push((loaded && !plan) || view?.until.state === 'past' ? '/payday-setup' : '/payday')} />;
}

export function billsValue(view: BillsView): { value: string; warning: boolean } {
  const { count, overdue, before, beforeCentavos, done } = view;
  if (!count) return { value: 'Add your first', warning: false };
  if (overdue.length) return { value: `${overdue.length} overdue`, warning: true };
  if (before.length) return { value: `${shortPesos(beforeCentavos)} ${view.sahod ? 'before sahod' : 'due'}`, warning: false };
  return { value: done.length ? 'All paid' : 'None due', warning: false };
}

export function BillsTile() {
  const router = useSafeRouter(), { view } = useBills();
  return <FeatureTile icon={ManageIcons.bills} title="Bills" {...(view ? billsValue(view) : { value: '' })} onPress={() => router.push('/bills')} />;
}

export function AlkansyaTile() {
  const router = useSafeRouter(), { data, error, reload } = useSavings();
  // Savings that could not be read are tried again with a tap.
  return <FeatureTile icon={ManageIcons.savings} title="Alkansya" value={error ? 'Could not load. Try again' : data ? alkansyaLine(data) : ''} warning={!!error}
    onPress={() => { if (error) void reload(); else router.push('/savings'); }} />;
}

export function WarningsManageRow() {
  const router = useSafeRouter(), { limitWarnings: on = NO_WARNINGS } = useBulsaTheme().preferences;
  const value = [on.at80 && '80%', on.at90 && '90%'].filter(Boolean).join(' and ');
  return <ManageRow title="Early warnings" spoken="Before you reach a limit" value={value || 'Off'} onPress={() => router.push('/limit-warnings')} />;
}
