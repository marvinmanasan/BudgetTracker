import { getCategoryPlan } from '../storage/categories';
import { ensureMonthlyLimit } from '../storage/budgets';
import { localDate } from '../lib/validation';
import { createSharedFamily, useSharedResource } from './shared-data';

type CategoryPlan = Awaited<ReturnType<typeof getCategoryPlan>>;

// One shared copy per month. The current month's limit is created on first read, as before.
export const categoryPlanResource = createSharedFamily<CategoryPlan>(async month => {
  let next = await getCategoryPlan(month);
  if (next.limitCentavos === null && month === localDate().slice(0, 7)) {
    await ensureMonthlyLimit(month);
    next = await getCategoryPlan(month);
  }
  return next;
}, 'Could not read category limits.');

export function useCategoryPlan(month: string) {
  const { data, loaded, loading, error, staleError, reload } = useSharedResource(categoryPlanResource(month));
  return { plan: data, loading, error, staleError, reload, resolved: loaded ? month : '' };
}
