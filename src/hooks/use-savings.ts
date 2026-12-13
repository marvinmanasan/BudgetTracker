import { getSavings, type Savings } from '../storage/savings';
import { createSharedResource, useSharedResource } from './shared-data';

export const savingsResource = createSharedResource<Savings>(getSavings, 'Could not read savings.');

export function useSavings() {
  const { data, loading, error, staleError, reload } = useSharedResource(savingsResource);
  return { data, loading, error, staleError, reload };
}
