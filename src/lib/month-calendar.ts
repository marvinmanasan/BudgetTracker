import type { ActivitySection } from './activity';
import { spendingRange } from './spending-statistics';

export type CalendarDay = { date: string; spentCentavos: number; incomeCentavos: number; /** After today, with nothing recorded. */ empty: boolean };

/** The weeks of a month, Monday first. null fills the places before the 1st and after the last day. */
export function calendarWeeks(sections: ActivitySection[], month: string, today: string): (CalendarDay | null)[][] {
  const { start, end } = spendingRange(`${month}-01`, 'month');
  const byDate = new Map(sections.filter(section => section.date >= start && section.date <= end).map(section => [section.date, section.data]));
  const weeks: (CalendarDay | null)[][] = [];
  let week: (CalendarDay | null)[] = Array((new Date(`${start}T00:00:00Z`).getUTCDay() + 6) % 7).fill(null);
  for (let day = 1; day <= Number(end.slice(8, 10)); day++) {
    const date = `${month}-${String(day).padStart(2, '0')}`;
    const rows = byDate.get(date);
    let spentCentavos = 0, incomeCentavos = 0;
    for (const row of rows ?? []) {
      if (row.type === 'expense') spentCentavos -= row.amount;
      else if (row.type === 'income') incomeCentavos += row.amount;
    }
    week.push({ date, spentCentavos, incomeCentavos, empty: date > today && !rows });
    if (week.length === 7) { weeks.push(week); week = []; }
  }
  if (week.length) { while (week.length < 7) week.push(null); weeks.push(week); }
  return weeks;
}

/** The day that opens with a month: today, or else the last day with a record. */
export function openingDay(sections: ActivitySection[], month: string, today: string): string {
  if (month === today.slice(0, 7)) return today;
  return sections.find(section => section.date.startsWith(month))?.date ?? `${month}-01`;
}

/** Records dated later than today keep their month in reach. */
export function lastMonth(sections: ActivitySection[], today: string): string {
  const month = today.slice(0, 7), latest = sections[0]?.date.slice(0, 7) ?? month;
  return latest > month ? latest : month;
}

/** An amount for a small space: 268, 1.5k, 29.5k, 1.2M. */
export function smallAmount(centavos: number): string {
  const pesos = centavos / 100;
  if (pesos < 1) return pesos.toFixed(2);
  if (Math.round(pesos) < 1000) return String(Math.round(pesos));
  const [value, unit] = pesos < 999_500 ? [pesos / 1000, 'k'] : pesos < 999_500_000 ? [pesos / 1e6, 'M'] : [pesos / 1e9, 'B'];
  return (value < 99.95 ? value.toFixed(1).replace('.0', '') : String(Math.round(value))) + unit;
}
