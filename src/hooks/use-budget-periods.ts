import { getBudgetPeriods } from '../storage/budget-periods';
import type { BudgetPeriod } from '../lib/budget-periods';
import { createSharedResource, useSharedResource } from './shared-data';

export const budgetPeriodsResource = createSharedResource<BudgetPeriod[]>(getBudgetPeriods, 'Could not read spending plans.');

export function useBudgetPeriods() {
  const { data, loaded, loading, error, staleError, reload } = useSharedResource(budgetPeriodsResource);
  return { periods: data ?? [], loaded, loading, error, staleError, reload };
}
