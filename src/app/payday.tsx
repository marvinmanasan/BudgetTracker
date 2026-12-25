import { Redirect } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { BulsaButton } from '../components/bulsa-button';
import { BackButton, ReadState, RefreshError, useUI } from '../components/bulsa-form';
import { BulsaScreen } from '../components/bulsa-screen';
import { SegmentedControl } from '../components/bulsa-ui';
import { PaydayPocket } from '../components/payday-pocket';
import { PaydayCard, PaydayDivider, PaydayIcons, PaydayRow, PaydaySwitch } from '../components/payday-rows';
import { Sobres } from '../components/payday-sobres';
import { CADENCE_NAMES, paydayNote, perDayPesos, pocketWords, savePayday, usePayday, whatIfText, type PaydayView } from '../hooks/use-payday';
import { useResponsive } from '../hooks/use-responsive';
import { useSafeRouter } from '../hooks/use-safe-router';
import { shortPesos } from '../lib/alkansya';
import { longDay, monthDay, shortDay } from '../lib/day-names';
import { WHAT_IF_CENTAVOS } from '../lib/payday';
import { shiftLimitDate } from '../lib/spending-limits';
import { feedback } from '../services/feedback';
import type { PaydayPlan } from '../types/daily';

const PICKS = WHAT_IF_CENTAVOS.map((centavos, at) => ({ value: String(at), label: shortPesos(centavos) }));

export default function Payday() {
  const { plan, view, loaded, today, hasWallet, error, staleError, reload } = usePayday();
  const router = useSafeRouter(), ui = useUI();
  // Set up for the first time: straight to the form. After Clear Payday this screen stays and offers it.
  const [hadPlan, setHadPlan] = useState(!!plan);
  if (plan && !hadPlan) setHadPlan(true);
  if (loaded && !plan && !hadPlan) return <Redirect href="/payday-setup" />;
  return <BulsaScreen header={<BackButton />}>
    {loaded && !plan ? <>
      <Text accessibilityRole="header" style={ui.title}>Until sahod</Text>
      <Text style={ui.body}>Set your payday to see how much you can spend each day.</Text>
      <BulsaButton title="Set Your Payday" onPress={() => router.push('/payday-setup')} />
    </> : !plan || !view ? <ReadState loading={!error} error={error} retry={reload} />
      : <PaydayDetails plan={plan} view={view} today={today} hasWallet={hasWallet} staleError={staleError} reload={reload} />}
  </BulsaScreen>;
}

function PaydayDetails({ plan, view, today, hasWallet, staleError, reload }: { plan: PaydayPlan; view: PaydayView; today: string; hasWallet: boolean; staleError: string; reload: () => void }) {
  const router = useSafeRouter(), ui = useUI(), { contentWidth, fontScale } = useResponsive();
  const { until, limit, waiting, totalCentavos, title } = view;
  const [picked, setPicked] = useState('');
  const setup = () => router.push('/payday-setup'), addIncome = () => router.push({ pathname: '/entry', params: { type: 'income' } });

  const past = until.days === null;
  const pick = picked && !past && !waiting ? Number(picked) : null, words = pocketWords(view, pick);
  const now = until.perDayCentavos ?? 0, chosen = pick === null ? null : until.whatIf[pick];
  // Today's bill shows what is picked, the others what is left for them. Now is four fifths of a full envelope.
  const full = (centavos: number) => now > 0 ? Math.min(1, centavos / now * 0.8) : 0;
  const filled = !past && !waiting && now > 0;
  const last = past ? today : shiftLimitDate(today, until.sobres.drawn - 1), many = until.sobres.drawn > 1;
  const note = past || waiting ? '' : paydayNote(view);

  return <>
    <Text accessibilityRole="header" style={ui.title}>{title}</Text>
    <RefreshError error={staleError} retry={reload} />
    {past ? <PaydayPocket label={until.state === 'today' ? 'Your payday' : 'Your last payday'} value={until.state === 'today' ? 'Today' : monthDay(plan.anchorDate, true)}
      line={until.state === 'today' ? longDay(today) : 'It does not repeat.'} envelope={waiting} empty spoken={`${until.state === 'today' ? 'Your payday is today' : `Your last payday was ${longDay(plan.anchorDate)}`}`} />
      : waiting ? <PaydayPocket label="Next one in" value={`${until.days} ${until.days === 1 ? 'day' : 'days'}`} line={longDay(until.payday!)} envelope spoken={`Next one in ${until.days} days, ${longDay(until.payday!)}`} />
      : <PaydayPocket label="You can spend" value={words.amount} word={words.word} line={words.line} empty={!filled} spoken={`You can spend ${words.amount} ${words.word}. ${words.line}`} />}
    {waiting && <BulsaButton title="Add Income" sound="open" onPress={addIncome} />}
    {past && !waiting && <BulsaButton title="Set Next Payday" sound="open" onPress={setup} />}
    {!!note && <Text style={ui.body}>{note}</Text>}
    {!past && !waiting && totalCentavos <= 0 && (hasWallet ? <BulsaButton title="Add Income" sound="open" onPress={addIncome} />
      : <BulsaButton title="Set Up Wallets" onPress={() => router.goToTab('/wallets')} />)}

    {!past && <View style={{ gap: 16, marginTop: 8 }}>
      <Text accessibilityRole="header" style={ui.heading}>One sobre a day</Text>
      <Sobres from={today} drawn={until.sobres.drawn} filled={filled} today={chosen ? full(chosen.spendCentavos) : 0.8} others={chosen ? full(chosen.perDayCentavos ?? 0) : 0.8} width={contentWidth} fontScale={fontScale}
        label={`${until.sobres.drawn} ${filled ? '' : 'empty '}${many ? 'envelopes' : 'envelope'}, ${monthDay(today)}${many ? ` to ${monthDay(last)}` : ''}${!filled ? '' : chosen ? `, holding ${shortPesos(chosen.spendCentavos)} today${chosen.perDayCentavos === null ? '' : ` and ${perDayPesos(chosen.perDayCentavos)} on the other days`}` : `, holding ${words.amount}${many ? ' each' : ''}`}`} />
      {(until.sobres.more > 0 || waiting) && <Text style={ui.caption}>{[until.sobres.more > 0 ? `And ${until.sobres.more} more ${until.sobres.more === 1 ? 'day' : 'days'}.` : '', waiting ? 'They fill up when you add your sahod.' : ''].filter(Boolean).join(' ')}</Text>}
    </View>}

    {!past && !waiting && <View style={{ gap: 16, marginTop: 8 }}>
      <Text accessibilityRole="header" style={ui.heading}>If you spend today</Text>
      {/* A second tap on the same amount takes it back. */}
      <SegmentedControl label="Spend today" options={PICKS} value={picked} onChange={value => setPicked(before => before === value ? '' : value)} />
      <Text accessibilityLiveRegion="polite" style={ui.body}>{whatIfText(view, pick)}</Text>
    </View>}

    <View style={{ marginTop: 8 }}><PaydayCard>
      {!past && !waiting && <>
        {limit ? <PaydayRow icon={PaydayIcons.limit} hue="gold" title={limit.name} text={`${shortPesos(limit.spentCentavos)} spent of ${shortPesos(limit.limitCentavos)}`} hint="Opens Budgets" onPress={() => router.goToTab('/budgets')} />
          : <PaydayRow icon={PaydayIcons.limit} hue="gold" title="No spending limit" text="Set one to count it in" onPress={() => router.push('/spending-limit')} />}
        <PaydayDivider />
      </>}
      {past || waiting ? <PaydayRow icon={PaydayIcons.date} hue="orange" title="Schedule" text={CADENCE_NAMES[plan.cadence]} hint="Changes your payday" onPress={setup} />
        : <PaydayRow icon={PaydayIcons.date} hue="orange" title="Next sahod" value={shortDay(until.payday!, today)} hint="Changes your payday" onPress={setup} />}
      <PaydayDivider />
      <PeligroSwitch plan={plan} />
    </PaydayCard></View>
  </>;
}

function PeligroSwitch({ plan }: { plan: PaydayPlan }) {
  const ui = useUI();
  // The switch moves with the tap. It goes back only when the save fails.
  const [wanted, setWanted] = useState<boolean | null>(null), [error, setError] = useState('');
  async function change(showLowFirst: boolean) {
    if (wanted !== null) return;
    setWanted(showLowFirst); setError('');
    try { await savePayday({ ...plan, showLowFirst }); }
    catch (cause) { feedback('error'); setError(cause instanceof Error ? cause.message : 'Could not save. Please try again.'); }
    finally { setWanted(null); }
  }
  return <>
    <PaydaySwitch title="Petsa de peligro" text={`Show this first when I have less than ${shortPesos(plan.lowPerDayCentavos)} a day`} value={wanted ?? plan.showLowFirst} onChange={value => void change(value)} />
    {!!error && <Text accessibilityLiveRegion="polite" style={[ui.error, { paddingBottom: 12 }]}>{error}</Text>}
  </>;
}
