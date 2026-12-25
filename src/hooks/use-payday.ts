import { useMemo } from 'react';
import { shortPesos } from '../lib/alkansya';
import { periodSpending, type BudgetPeriod } from '../lib/budget-periods';
import { formatCentavos } from '../lib/money';
import { limitOnDate, nextPayday, perDayText, untilSahod } from '../lib/payday';
import { shiftLimitDate, type SpendingLimit } from '../lib/spending-limits';
import { monthDay } from '../lib/day-names';
import { clearPaydayPlan, savePaydayPlan } from '../storage/payday';
import type { PaydayCadence, PaydayPlan } from '../types/daily';
import type { Ledger } from '../types/wallet';
import { paydayResource, showSaved } from './daily-store';
import { useSharedResource } from './shared-data';
import { useBudgetPeriods } from './use-budget-periods';
import { useCurrentDate } from './use-current-date';
import { useLedger } from './use-ledger';
import { useMonthlyLimit } from './use-monthly-limit';
import { useSpendingLimits } from './use-spending-limits';

export const CADENCE_NAMES: Record<PaydayCadence, string> = { weekly: 'Weekly', biweekly: 'Every two weeks', semimonthly: '15th and end of the month', monthly: 'Monthly', once: 'One date' };

type Records = { data: Ledger; rules: SpendingLimit[]; periods: BudgetPeriod[]; monthlyCentavos: number | null; today: string };

/** The spending limit now in use, as a card shows it. */
export function limitInUse({ data, today, ...limits }: Records) {
  const period = limitOnDate(limits, today);
  if (!period) return null;
  const cadence = period.id === 'month' ? 'Monthly' : limits.rules.find(rule => rule.id === period.id)?.cadence;
  const spentCentavos = periodSpending(data, period), next = shiftLimitDate(period.endDate, 1);
  return {
    name: cadence && cadence !== 'Custom' ? `${cadence} limit` : 'Spending limit',
    limitCentavos: period.limitCentavos, spentCentavos, leftCentavos: period.limitCentavos - spentCentavos,
    /** The day it starts from zero again. null when it does not repeat. */
    startsAgain: cadence && cadence !== 'Custom' && limitOnDate(limits, next)?.id === period.id ? next : null,
  };
}

export function paydayView({ plan, totalCentavos, ...records }: Records & { plan: PaydayPlan; totalCentavos: number }) {
  const until = untilSahod({ plan, totalCentavos, ...records });
  // On payday the days fill up once an income is recorded, and the count goes on to the next one.
  const waiting = until.state === 'today' && !records.data.transactions.some(record => record.type === 'income' && record.date === records.today);
  const title = until.state === 'today' && !waiting && until.days !== null ? `${until.days} ${until.days === 1 ? 'day' : 'days'} until sahod` : until.countText;
  return { until, limit: limitInUse(records), totalCentavos, waiting, title };
}
export type PaydayView = ReturnType<typeof paydayView>;

// Overview and the payday screen show the same numbers, so they are worked out once per copy of the records.
let last: { from: unknown[]; view: PaydayView } | null = null;
function sharedView(input: Parameters<typeof paydayView>[0]) {
  const from = [input.plan, input.data, input.rules, input.periods, input.monthlyCentavos, input.today, input.totalCentavos];
  if (!last || last.from.some((value, at) => value !== from[at])) last = { from, view: paydayView(input) };
  return last.view;
}

/** plan is null once loaded when no payday is set up. view needs a plan and every record behind it. */
export function usePayday() {
  const today = useCurrentDate();
  const saved = useSharedResource(paydayResource), ledger = useLedger(), limits = useSpendingLimits(), plans = useBudgetPeriods(), month = useMonthlyLimit(today.slice(0, 7));
  const plan = saved.data, data = ledger.data, totalCentavos = ledger.balances?.totalCentavos;
  const { rules } = limits, { periods } = plans, ready = limits.loaded && plans.loaded && !!month.resolvedMonth, monthlyCentavos = month.value;
  const view = useMemo(() => plan && data && totalCentavos !== undefined && ready ? sharedView({ plan, data, rules, periods, monthlyCentavos, today, totalCentavos }) : null,
    [plan, data, rules, periods, monthlyCentavos, today, totalCentavos, ready]);
  return {
    today, plan, loaded: saved.loaded, view,
    hasWallet: !!ledger.balances?.wallets.some(wallet => wallet.configured),
    error: saved.error || ledger.error || limits.error || plans.error || month.error,
    staleError: saved.staleError || ledger.staleError || limits.staleError || plans.staleError || month.staleError,
    reload: () => { void saved.reload(); void ledger.reload(); limits.reload(); void plans.reload(); void month.reload(); },
  };
}

let saving = false;
async function keep(work: () => Promise<PaydayPlan | null>): Promise<boolean> {
  if (saving) return false;
  saving = true;
  try { showSaved(paydayResource, await work()); return true; }
  finally { saving = false; }
}
/** Saves the schedule and shows it at once. False when another save is still running. */
export const savePayday = (plan: PaydayPlan) => keep(() => savePaydayPlan(plan));
export const clearPayday = () => keep(() => clearPaydayPlan());

// Whole pesos, as the pocket shows them. Under ₱1 the centavos stay.
const shown = (centavos: number) => centavos < 100 ? centavos : centavos - centavos % 100;
export const perDayPesos = (centavos: number) => shortPesos(shown(centavos));
const limitName = (view: PaydayView) => `your ${view.limit?.name.toLowerCase() ?? 'limit'}`;

/** What the pocket says. word stands beside the amount. */
export function pocketWords(view: PaydayView, pick: number | null) {
  const { until, limit, totalCentavos } = view, now = until.perDayCentavos ?? 0;
  const next = pick === null ? null : until.whatIf[pick]?.perDayCentavos ?? null;
  // Over the limit, a pick changes nothing on the pocket unless a new limit starts tomorrow.
  const after = until.overLimitCentavos && !next ? null : next;
  return {
    amount: perDayPesos(after ?? now),
    word: after !== null ? 'a day from tomorrow' : until.days === 1 ? 'today' : 'a day',
    line: until.overLimitCentavos ? `${formatCentavos(until.overLimitCentavos)} over ${limitName(view)}`
      : until.source === 'limit' && limit ? `${formatCentavos(limit.leftCentavos)} left to spend` : `${formatCentavos(totalCentavos)} in Total Budget`,
    spoken: perDayText(after ?? now),
  };
}

/** What stays true when the limit is passed, or when there is nothing to share out. */
export function paydayNote({ until, limit, totalCentavos }: PaydayView): string {
  if (until.overLimitCentavos) return [
    totalCentavos > 0 ? `You still have ${formatCentavos(totalCentavos)} in Total Budget.` : '',
    limit?.startsAgain ? `Your ${limit.name.toLowerCase()} starts again on ${monthDay(limit.startsAgain)}.` : '',
  ].filter(Boolean).join(' ');
  return totalCentavos <= 0 ? 'There is no money in Total Budget to share out yet.' : '';
}

/** The answer to "If you spend today". Nothing here is saved. */
export function whatIfText(view: PaydayView, pick: number | null): string {
  const { until, totalCentavos } = view, over = until.overLimitCentavos;
  if (pick === null) return over ? 'Pick an amount to see what changes.' : 'Pick an amount to see the days after.';
  const { spendCentavos, perDayCentavos, overLimitCentavos } = until.whatIf[pick], now = until.perDayCentavos ?? 0;
  if (over) return spendCentavos ? `${shortPesos(spendCentavos)} today makes it ${formatCentavos(overLimitCentavos)} over.` : `You stay at ${formatCentavos(over)} over.`;
  const extra = spendCentavos > Math.max(0, totalCentavos) ? ' That is more than your Total Budget.'
    : overLimitCentavos ? ` That is ${formatCentavos(overLimitCentavos)} over ${limitName(view)}.` : '';
  if (perDayCentavos === null) return `Sahod is tomorrow.${extra || ` ${shortPesos(Math.max(0, now - spendCentavos))} would be left for today.`}`;
  const others = until.days! - 1, change = shown(perDayCentavos) - shown(now);
  return `${others === 1 ? 'Tomorrow gets' : `The other ${others} days get`} ${perDayPesos(perDayCentavos)}${others === 1 ? '' : ' each'}, ${change ? `${shortPesos(Math.abs(change))} ${change > 0 ? 'more' : 'less'}` : 'same as now'}.${extra}`;
}

/** The paydays that follow, for the setup form. known is the date in the form. */
export function paydayPreview(plan: Pick<PaydayPlan, 'cadence' | 'anchorDate'>, today: string): { next: string | null; text: string } {
  const next = nextPayday(plan, today);
  if (plan.cadence === 'once') return { next, text: next ? 'It does not repeat' : 'Choose today or a later date' };
  const following = (date: string) => nextPayday(plan, shiftLimitDate(date, 1))!;
  // The date in the form is said already, so it is not repeated. An older or far date starts from the real next one.
  const first = next === plan.anchorDate || plan.cadence === 'semimonthly' ? following(next!) : next!;
  return { next, text: `${first === next ? 'Next are' : 'Then'} ${monthDay(first, true)} and ${monthDay(following(first), true)}` };
}
