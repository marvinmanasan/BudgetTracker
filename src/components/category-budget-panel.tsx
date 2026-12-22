import { useSafeRouter } from '../hooks/use-safe-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import type { Ledger } from '../types/wallet';
import { useCategoryIcons } from '../hooks/use-category-icons';
import { useCategoryPlan } from '../hooks/use-category-plan';
import { categoryBudgetSummary } from '../lib/category-budgets';
import { ListRow } from './bulsa-ui';
import { ManageIcons } from './spending-limits-panel';

// The monthly plan's Category limits row in Budgets › Manage. It only shows while the month has a
// monthly limit; it opens the Category limits screen, which shows each category's bar.
export function CategoryBudgetPanel({ data, month, title = 'Category limits' }: { data: Ledger; month: string; title?: string }) {
  const [lastHeight, setLastHeight] = useState(0);
  const router = useSafeRouter();
  const { renames } = useCategoryIcons();
  const { plan, loading: hookLoading, error, resolved } = useCategoryPlan(month);
  // Only a new month counts as loading; a refresh of the same month keeps the row on screen.
  const loading = hookLoading && (resolved !== month || !plan);
  const result = useMemo(() => {
    if (loading || !plan || plan.limitCentavos === null) return null;
    try { return { summary: categoryBudgetSummary(data, month, plan.limitCentavos, plan.allocations, renames), error: '' }; }
    catch (cause) { return { summary: null, error: cause instanceof Error ? cause.message : 'Could not calculate category spending.' }; }
  }, [data, month, plan, loading, renames]);
  if (loading && !error) return <View accessibilityLabel="Updating category limits" accessibilityState={{ busy: true }} style={{ minHeight: lastHeight }} />;
  if (!error && (!plan || plan.limitCentavos === null)) return null;
  const over = result?.summary?.buckets.filter(bucket => bucket.status === 'over').length ?? 0;
  const count = plan?.allocations.length ?? 0;
  const summary = error || result?.error ? 'Could not load' : over ? `${over} over limit` : count ? `${count} set` : 'Not set';
  return <View onLayout={event => { setLastHeight(event.nativeEvent.layout.height); }}>
    <ListRow icon={ManageIcons.categories} title={title} value={summary} tone={over && !error ? 'warning' : undefined}
      onPress={() => router.push({ pathname: '/category-limits', params: { month } })} />
  </View>;
}
