import type { PaydayPlan } from '../types/daily';
import type { Ledger } from '../types/wallet';
import { shortPesos } from './alkansya';
import { periodSpending, type BudgetPeriod } from './budget-periods';
import { shiftMonth } from './display-date';
import { limitWindow, resolveSpendingLimit, shiftLimitDate, type SpendingLimit } from './spending-limits';
import { validateCentavos, validateDate } from './validation';

export const DEFAULT_LOW_PER_DAY_CENTAVOS = 15000;
export const MAX_SOBRES = 14;
export const WHAT_IF_CENTAVOS = [0, 10000, 30000, 60000];

export type LimitInUse = { startDate: string; endDate: string; leftCentavos: number };

const dayNumber = (date: string) => new Date(date + 'T00:00:00Z').getTime() / 86_400_000;
const daysBetween = (from: string, to: string) => dayNumber(to) - dayNumber(from);
const lastDay = (date: string) => limitWindow('Monthly', date).endDate;

/** The first payday on or after a date. null once a one-time date has passed. */
export function nextPayday({ cadence, anchorDate }: Pick<PaydayPlan, 'cadence' | 'anchorDate'>, from: string): string | null {
  validateDate(anchorDate);
  validateDate(from);
  switch (cadence) {
    case 'weekly':
    case 'biweekly': {
      const step = cadence === 'weekly' ? 7 : 14;
      // The known payday can be before or after today.
      return shiftLimitDate(from, (daysBetween(from, anchorDate) % step + step) % step);
    }
    case 'semimonthly': {
      const middle = from.slice(0, 8) + '15';
      return from <= middle ? middle : lastDay(from);
    }
    case 'monthly': {
      const inMonth = (month: string) => {
        const wanted = `${month}-${anchorDate.slice(8)}`, last = lastDay(month + '-01');
        return wanted < last ? wanted : last;
      };
      const thisMonth = inMonth(from.slice(0, 7));
      return thisMonth >= from ? thisMonth : inMonth(shiftMonth(from.slice(0, 7), 1));
    }
    case 'once': return anchorDate >= from ? anchorDate : null;
    default: throw new Error('Choose how often you get paid.');
  }
}

/** Days run from today to the day before payday. On payday itself, they already lead to the next one. */
export function sahodCount(plan: Pick<PaydayPlan, 'cadence' | 'anchorDate'>, today: string) {
  const coming = nextPayday(plan, today);
  const isToday = coming === today;
  const next = isToday ? nextPayday(plan, shiftLimitDate(today, 1)) : coming;
  // Not after today only at the last supported date.
  const payday = next && next > today ? next : null;
  const state: 'counting' | 'today' | 'past' = isToday ? 'today' : payday ? 'counting' : 'past';
  return { state, payday, days: payday ? daysBetween(today, payday) : null };
}

/**
 * The smaller of two shares, both rounded down to a centavo so the days never add up to more than there is.
 * The limit is shared over every day to its own end: a payday does not renew it.
 */
export function amountPerDay({ today, days, totalCentavos, limit }: { today: string; days: number; totalCentavos: number; limit: LimitInUse | null }) {
  validateCentavos(totalCentavos);
  const share = (centavos: number, count: number) => Math.floor(Math.max(0, centavos) / count);
  const fromTotal = share(totalCentavos, days);
  const fromLimit = limit ? share(limit.leftCentavos, daysBetween(today, limit.endDate) + 1) : Infinity;
  const source: 'limit' | 'total' = fromLimit <= fromTotal ? 'limit' : 'total';
  return { perDayCentavos: Math.min(fromLimit, fromTotal), source, overLimitCentavos: limit ? Math.max(0, -limit.leftCentavos) : 0 };
}

/** Whole pesos, rounded down. Under ₱1 the centavos show, so a small amount does not look like nothing. */
export function perDayText(perDayCentavos: number): string {
  return `${shortPesos(perDayCentavos < 100 ? perDayCentavos : perDayCentavos - perDayCentavos % 100)} a day`;
}

/** The limit in use on a date: a repeating or dated one first, then the month's own, which carries over to later months. */
export function limitOnDate({ rules, periods, monthlyCentavos }: Pick<SahodInput, 'rules' | 'periods' | 'monthlyCentavos'>, date: string): BudgetPeriod | undefined {
  const period = resolveSpendingLimit(rules, periods, date);
  if (period || monthlyCentavos === null) return period;
  return { id: 'month', title: 'Monthly spending limit', ...limitWindow('Monthly', date), limitCentavos: monthlyCentavos };
}

/** One sobre for each day. The ones that are not drawn are a number. */
export function sobres(days: number) {
  const drawn = Math.min(days, MAX_SOBRES);
  return { drawn, more: days - drawn };
}

type SahodInput = { plan: PaydayPlan; today: string; totalCentavos: number; data: Ledger; rules: SpendingLimit[]; periods: BudgetPeriod[]; monthlyCentavos: number | null };

export function untilSahod({ plan, today, totalCentavos, data, ...limits }: SahodInput) {
  validateCentavos(totalCentavos);
  const count = sahodCount(plan, today), { state, days } = count;
  const countText = state === 'today' ? 'Sahod today' : days === null ? 'Set your next payday' : `${days} ${days === 1 ? 'day' : 'days'} until sahod`;
  if (days === null) {
    return { ...count, countText, perDayCentavos: null, source: null, perDayText: '', overLimitCentavos: 0, overText: '', low: false, showFirst: false, sobres: sobres(0), whatIf: [] };
  }
  const limitOn = (date: string): LimitInUse | null => {
    const period = limitOnDate(limits, date);
    return period ? { startDate: period.startDate, endDate: period.endDate, leftCentavos: period.limitCentavos - periodSpending(data, period) } : null;
  };
  const limit = limitOn(today), tomorrow = shiftLimitDate(today, 1);
  const amount = amountPerDay({ today, days, totalCentavos, limit });
  const nextLimit = days > 1 ? limitOn(tomorrow) : null;
  // The other days, as the card would show them tomorrow. A limit that starts tomorrow is not touched by today's spending.
  const whatIf = WHAT_IF_CENTAVOS.map(spendCentavos => ({
    spendCentavos,
    perDayCentavos: days === 1 ? null : amountPerDay({
      today: tomorrow, days: days - 1, totalCentavos: totalCentavos - spendCentavos,
      limit: nextLimit && nextLimit.startDate <= today ? { ...nextLimit, leftCentavos: nextLimit.leftCentavos - spendCentavos } : nextLimit,
    }).perDayCentavos,
    overLimitCentavos: limit ? Math.max(0, spendCentavos - limit.leftCentavos) : 0,
  }));
  const low = amount.perDayCentavos < plan.lowPerDayCentavos;
  return {
    ...count, ...amount, countText,
    perDayText: perDayText(amount.perDayCentavos),
    overText: amount.overLimitCentavos ? `${shortPesos(amount.overLimitCentavos)} over your limit` : '',
    low, showFirst: low && plan.showLowFirst,
    sobres: sobres(days), whatIf,
  };
}
