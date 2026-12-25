import { monthName } from './display-date';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "Saturday", for a YYYY-MM-DD day. */
export function weekdayName(date: string): string {
  return WEEKDAYS[new Date(date + 'T00:00:00Z').getUTCDay()];
}

/** "December 19", or "Dec 19" when short. */
export function monthDay(date: string, short = false): string {
  const month = monthName(date).split(' ')[0];
  return `${short ? month.slice(0, 3) : month} ${Number(date.slice(8, 10))}`;
}

/** "Saturday, December 19" */
export function longDay(date: string): string { return `${weekdayName(date)}, ${monthDay(date)}`; }

/** "Sat, Dec 19", with the year when it is not the year of today. */
export function shortDay(date: string, today: string): string {
  const year = date.slice(0, 4);
  return `${weekdayName(date).slice(0, 3)}, ${monthDay(date, true)}${year === today.slice(0, 4) ? '' : `, ${year}`}`;
}
