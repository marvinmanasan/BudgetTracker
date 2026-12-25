import { useMoneyHidden, HIDDEN_AMOUNT } from '../hooks/money-privacy';
import { perDayPesos, usePayday, type PaydayView } from '../hooks/use-payday';
import { useSafeRouter } from '../hooks/use-safe-router';
import { PaydayCard, PaydayIcons, PaydayRow } from './payday-rows';

/** What the card says. Hidden, it names no amount and does not tell whether the limit is passed. */
export function lowCardText({ until, waiting }: PaydayView, hidden: boolean): string {
  if (waiting) return 'Sahod today. Add it to fill the days ahead.';
  const days = until.days === 1 ? 'Sahod is tomorrow.' : `${until.days} days until sahod.`;
  return `${hidden ? HIDDEN_AMOUNT : perDayPesos(until.perDayCentavos ?? 0)} a day. ${days}`;
}

/** On top of Overview while the switch is on and the amount for a day is below the chosen one. Otherwise nothing. */
export function PaydayLowCard() {
  const router = useSafeRouter(), hidden = useMoneyHidden(), { view } = usePayday();
  if (!view?.until.showFirst) return null;
  const text = lowCardText(view, hidden);
  return <PaydayCard>
    <PaydayRow icon={PaydayIcons.bell} hue="red" title="Petsa de peligro" text={text} hint="Opens Until sahod" spoken={hidden && !view.waiting ? text.replace(`${HIDDEN_AMOUNT} a day`, 'Amount hidden') : undefined} onPress={() => router.push('/payday')} />
  </PaydayCard>;
}
