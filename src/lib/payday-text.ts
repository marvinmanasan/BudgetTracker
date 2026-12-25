import type { PaydayPlan } from '../types/daily';
import { readableDateRange } from './display-date';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ordinal = (day: number) => `${day}${day >= 11 && day <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][day % 10] ?? 'th'}`;

/** The payday schedule in a few words, for the Settings row. */
export function paydayPlanText({ cadence, anchorDate }: Pick<PaydayPlan, 'cadence' | 'anchorDate'>): string {
  // Read as UTC on both sides, so the time zone never moves the day.
  const weekday = DAYS[new Date(anchorDate + 'T00:00:00Z').getUTCDay()], day = Number(anchorDate.slice(8));
  switch (cadence) {
    case 'weekly': return `Every ${weekday}`;
    case 'biweekly': return `Every two weeks, ${weekday}`;
    case 'semimonthly': return '15th and end of the month';
    case 'monthly': return day === 31 ? 'End of every month' : `${ordinal(day)} of every month`;
    case 'once': return readableDateRange(anchorDate, anchorDate);
  }
}
