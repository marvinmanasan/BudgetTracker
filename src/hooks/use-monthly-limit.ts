import { getMonthlyLimit, getMonthlyLimits, ensureMonthlyLimit } from '../storage/budgets';
import { localDate } from '../lib/validation';
import { createSharedFamily, createSharedResource, useSharedResource } from './shared-data';

// One shared copy per month. The current month is created on first read, as before.
export const monthlyLimitResource = createSharedFamily<number | null>(
  month => month === localDate().slice(0, 7) ? ensureMonthlyLimit(month) : getMonthlyLimit(month),
  'Could not read the limit.',
);

export function useMonthlyLimit(month: string) {
  const { data, loaded, loading, error, staleError, reload } = useSharedResource(monthlyLimitResource(month));
  return { value: data, loading, error, staleError, reload, resolvedMonth: loaded ? month : '' };
}

// Every saved monthly limit (Budgets → History), shared and preloaded.
export const monthlyLimitsResource = createSharedResource(getMonthlyLimits, 'Could not read monthly limits.');
