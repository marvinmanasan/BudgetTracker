import { getSpendingLimits } from '../storage/spending-limits';
import type { SpendingLimit } from '../lib/spending-limits';
import { createSharedResource, useSharedResource } from './shared-data';

export const spendingLimitsResource = createSharedResource<SpendingLimit[]>(
  // Keep the screens' existing message for a failed read.
  () => getSpendingLimits().catch(() => { throw new Error('Could not load spending limits.'); }),
  'Could not load spending limits.',
);

// loaded: true once there is a copy to show, so screens keep it while refreshing.
export function useSpendingLimits() {
  const { data, loaded, loading, error, staleError, reload } = useSharedResource(spendingLimitsResource);
  return { rules: data ?? [], loaded, loading, error, staleError, reload: () => { void reload(); } };
}
