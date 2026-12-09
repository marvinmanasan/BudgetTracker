import { validateDate } from './validation';
import type { BudgetPeriod } from './budget-periods';

export const limitCadences = ['Daily', 'Weekly', 'Monthly', 'Custom'] as const;
export type LimitCadence = typeof limitCadences[number];
export type LimitAllocation = { category: string; limitCentavos: number };
export type SpendingLimit = {
  id: string; cadence: LimitCadence; startDate: string; endDate: string | null;
  limitCentavos: number; allocations: string;
};

export function shiftLimitDate(date: string, days: number) {
  const value = new Date(date + 'T00:00:00Z');
  value.setUTCDate(value.getUTCDate() + days);
  if (value.getUTCFullYear() < 1) return '0001-01-01';
  if (value.getUTCFullYear() > 9999) return '9999-12-31';
  return value.toISOString().slice(0, 10);
}

export function limitWindow(cadence: Exclude<LimitCadence, 'Custom'>, date: string) {
  const value = new Date(date + 'T00:00:00Z');
  if (cadence === 'Daily') return { startDate: date, endDate: date };
  if (cadence === 'Weekly') {
    const startDate = shiftLimitDate(date, -((value.getUTCDay() + 6) % 7));
    return { startDate, endDate: shiftLimitDate(startDate, 6) };
  }
  value.setUTCMonth(value.getUTCMonth() + 1, 0);
  return { startDate: date.slice(0, 7) + '-01', endDate: value.toISOString().slice(0, 10) };
}

export function limitAllocations(limit: SpendingLimit): LimitAllocation[] {
  const rows: unknown = JSON.parse(limit.allocations);
  return validateLimitAllocations(limit.limitCentavos, rows);
}

export function validateLimitAllocations(limitCentavos: number, rows: unknown): LimitAllocation[] {
  if (!Array.isArray(rows)) throw new Error('Check the category limits.');
  if (!Number.isSafeInteger(limitCentavos) || limitCentavos < 0) throw new Error('Enter a valid spending limit.');
  const seen = new Set<string>();
  let total = 0n;
  for (const row of rows) {
    if (!row || Object.keys(row).length !== 2 || typeof row.category !== 'string' || !row.category.trim()
      || row.category === 'Everything Else' || seen.has(row.category)
      || !Number.isSafeInteger(row.limitCentavos) || row.limitCentavos < 0) throw new Error('Check the category limits.');
    seen.add(row.category);
    total += BigInt(row.limitCentavos);
  }
  if (total > BigInt(limitCentavos)) throw new Error('Category limits must fit within your spending limit.');
  return rows;
}

export function validateSpendingLimit(limit: SpendingLimit) {
  if (!limit.id.trim() || !limitCadences.includes(limit.cadence) || !Number.isSafeInteger(limit.limitCentavos) || limit.limitCentavos < 0) {
    throw new Error('Enter a valid spending limit.');
  }
  validateDate(limit.startDate);
  if (limit.endDate !== null) validateDate(limit.endDate);
  if ((limit.cadence === 'Custom' && !limit.endDate) || (limit.endDate && limit.endDate < limit.startDate)) {
    throw new Error('Choose an end date on or after the start date.');
  }
  limitAllocations(limit);
}

export function recurringLimit(rules: SpendingLimit[], date: string) {
  return rules.find(rule => rule.cadence !== 'Custom' && rule.startDate <= date && (!rule.endDate || date <= rule.endDate));
}

export function resolveSpendingLimit(rules: SpendingLimit[], periods: BudgetPeriod[], date: string): BudgetPeriod | undefined {
  const custom = rules.find(rule => rule.cadence === 'Custom' && rule.startDate <= date && rule.endDate! >= date);
  const legacy = periods.find(period => period.startDate <= date && period.endDate >= date);
  if (legacy && !custom) return legacy;
  const rule = custom ?? recurringLimit(rules, date);
  if (!rule) return;
  const window = rule.cadence === 'Custom'
    ? { startDate: rule.startDate, endDate: rule.endDate! }
    : limitWindow(rule.cadence, date);
  return {
    id: rule.id, title: rule.cadence === 'Custom' ? 'Custom spending limit' : rule.cadence + ' spending limit',
    startDate: window.startDate < rule.startDate ? rule.startDate : window.startDate,
    endDate: rule.endDate && rule.endDate < window.endDate ? rule.endDate : window.endDate,
    limitCentavos: rule.limitCentavos,
  };
}
