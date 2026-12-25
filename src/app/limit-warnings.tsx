import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BulsaButton } from '../components/bulsa-button';
import { BackButton, ReadState, RefreshError, useUI } from '../components/bulsa-form';
import { BulsaScreen } from '../components/bulsa-screen';
import { RealMoney } from '../components/flow-parts';
import { ManageIcons } from '../components/manage-row';
import { PaydayCard, PaydayDivider, PaydaySwitch } from '../components/payday-rows';
import { SewnBar } from '../components/stitches';
import { useBudgetPeriods } from '../hooks/use-budget-periods';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useCurrentDate } from '../hooks/use-current-date';
import { useLedger } from '../hooks/use-ledger';
import { useMonthlyLimit } from '../hooks/use-monthly-limit';
import { limitInUse } from '../hooks/use-payday';
import { useResponsive } from '../hooks/use-responsive';
import { useSafeRouter } from '../hooks/use-safe-router';
import { useSpendingLimits } from '../hooks/use-spending-limits';
import { monthName } from '../lib/display-date';
import { NO_WARNINGS } from '../lib/limit-warnings';
import { formatCentavos } from '../lib/money';
import type { LimitWarnings } from '../lib/preferences';
import { feedback } from '../services/feedback';

const percent = { ios: 'percent', android: 'percent', web: 'percent' } as const;

/** When Bulsa speaks up before a spending limit is used up. */
export default function LimitWarningsScreen() {
  const ui = useUI(), router = useSafeRouter(), today = useCurrentDate(), { contentWidth } = useResponsive();
  const { colors: C, preferences, save } = useBulsaTheme();
  const ledger = useLedger(), limits = useSpendingLimits(), plans = useBudgetPeriods(), month = useMonthlyLimit(today.slice(0, 7));
  const sources = [ledger, limits, plans, month], error = sources.find(part => part.error)?.error ?? '';
  const reload = () => sources.forEach(part => { void part.reload(); });
  // A switch moves with the tap. It goes back only when the save fails.
  const [wanted, setWanted] = useState<LimitWarnings | null>(null), [failed, setFailed] = useState(false);
  const settings = wanted ?? preferences.limitWarnings ?? NO_WARNINGS;
  async function change(patch: Partial<LimitWarnings>) {
    if (wanted) return;
    const next = { ...settings, ...patch };
    setWanted(next); setFailed(false);
    if (!await save({ limitWarnings: next })) { feedback('error'); setFailed(true); }
    setWanted(null);
  }
  const ready = ledger.data && limits.loaded && plans.loaded && month.resolvedMonth;
  let limit: ReturnType<typeof limitInUse> = null, broken = '';
  if (ready) try { limit = limitInUse({ data: ledger.data!, rules: limits.rules, periods: plans.periods, monthlyCentavos: month.value, today }); }
  catch (cause) { broken = cause instanceof Error ? cause.message : 'Could not calculate spending.'; }
  // The month's own limit is named after the month, as on Budgets.
  const name = limit?.name === 'Monthly limit' ? `${monthName(today.slice(0, 7)).split(' ')[0]} limit` : limit?.name;
  const at = (share: number) => limit && limit.limitCentavos > 0 ? `${formatCentavos(Math.round(limit.limitCentavos * share / 100))} spent` : 'Of the limit in use';
  const left = limit?.leftCentavos ?? 0;
  return <BulsaScreen header={<BackButton />}>
    <Text accessibilityRole="header" style={ui.title}>Early Warnings</Text>
    <RefreshError error={sources.find(part => part.staleError)?.staleError ?? ''} retry={reload} />
    {!ready || error || broken ? <ReadState loading={!error && !broken} error={error || broken} retry={reload} /> : limit ? <View style={[ui.card, styles.limit]}>
      <View accessible style={styles.left}>
        <Text style={ui.caption}>{name}</Text>
        <RealMoney centavos={Math.abs(left)} size={36} lineHeight={40} centsSize={24} centsOpacity={0.8} color={left < 0 ? C.warning : C.text} maxWidth={contentWidth - 32} />
        <Text style={ui.caption}>{left < 0 ? 'over' : 'left to spend of'} {formatCentavos(limit.limitCentavos)}</Text>
      </View>
      <SewnBar value={limit.spentCentavos} whole={limit.limitCentavos} label={`${name} used`} color={C.progress} trackColor={C.track} overColor={C.warning} marks={[...settings.at80 ? [80] : [], ...settings.at90 ? [90] : []]} />
    </View> : <View style={[ui.card, styles.limit]}>
      <Text style={ui.body}>There is no spending limit yet, so there is nothing to warn about.</Text>
      <BulsaButton title="New Limit" onPress={() => router.push('/spending-limit')} />
    </View>}

    <View style={styles.section}>
      <Text accessibilityRole="header" style={ui.heading}>Tell me when I reach</Text>
      <PaydayCard>
        <PaydaySwitch icon={percent} hue="gold" title="80%" text={at(80)} value={settings.at80} onChange={at80 => void change({ at80 })} />
        <PaydayDivider />
        <PaydaySwitch icon={percent} hue="orange" title="90%" text={at(90)} value={settings.at90} onChange={at90 => void change({ at90 })} />
      </PaydayCard>
    </View>
    <View style={styles.section}>
      <Text accessibilityRole="header" style={ui.heading}>Also watch</Text>
      <PaydayCard>
        <PaydaySwitch icon={ManageIcons.categories} hue="plum" title="Category limits" text="Warns for each category with a limit" value={settings.categories} onChange={categories => void change({ categories })} />
      </PaydayCard>
    </View>
    {failed && <Text accessibilityLiveRegion="polite" style={ui.error}>Could not save. Please try again.</Text>}
    <Text style={ui.caption}>Each warning shows once per period, right after the expense that reached it. It is off until you turn it on.</Text>
  </BulsaScreen>;
}

const styles = StyleSheet.create({
  limit: { padding: 16, gap: 16 },
  left: { gap: 4 },
  section: { gap: 16, marginTop: 8 },
});
