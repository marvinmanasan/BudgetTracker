import { getMonthlyLimit, getMonthlyLimits, ensureMonthlyLimit } from '../storage/budgets';
import { localDate } from '../lib/validation';
import { createSharedFamily, createSharedResource, useSharedResource } from './shared-data';
import { useRefreshOnNewMonth } from './use-refresh-on-new-month';

// One shared copy per month. The current month is created on first read, as before. A copy read
// before the month began is read again once it is the current month.
export const monthlyLimitResource = createSharedFamily<number | null>(
  month => month === localDate().slice(0, 7) ? ensureMonthlyLimit(month) : getMonthlyLimit(month),
  'Could not read the limit.',
  () => localDate().slice(0, 7),
);

export function useMonthlyLimit(month: string) {
  const resource = monthlyLimitResource(month);
  const { data, loaded, loading, error, staleError, reload } = useSharedResource(resource);
  useRefreshOnNewMonth(resource);
  return { value: data, loading, error, staleError, reload, resolvedMonth: loaded ? month : '' };
}

// Every saved monthly limit (Budgets → History), shared and preloaded.
export const monthlyLimitsResource = createSharedResource(getMonthlyLimits, 'Could not read monthly limits.');
