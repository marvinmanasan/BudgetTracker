import { useSafeRouter } from '../hooks/use-safe-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import type { Ledger } from '../types/wallet';
import { useCategoryIcons } from '../hooks/use-category-icons';
import { useCategoryPlan } from '../hooks/use-category-plan';
import { categoryBudgetSummary } from '../lib/category-budgets';
import { FeatureTile, ManageIcons, ManageRow } from './manage-row';

// The month's Category limits on Budgets. It opens the Category limits screen, which shows each category's bar.
// tile: always there, also without a monthly limit, where that screen asks for one. Otherwise a row under an active
// limit, whose own caps take the tile. The row shows only while the month has a monthly limit.
export function CategoryBudgetPanel({ data, month, tile = false }: { data: Ledger; month: string; tile?: boolean }) {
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
  if (loading && !error && !tile) return <View accessibilityLabel="Updating category limits" accessibilityState={{ busy: true }} style={{ minHeight: lastHeight }} />;
  const none = !error && (!plan || plan.limitCentavos === null);
  if (none && !tile) return null;
  const over = result?.summary?.buckets.filter(bucket => bucket.status === 'over').length ?? 0;
  const count = plan?.allocations.length ?? 0;
  const summary = error || result?.error ? 'Could not load' : over ? `${over} over limit` : count ? `${count} set` : 'Not set';
  const open = () => router.push({ pathname: '/category-limits', params: { month } });
  if (tile) return <FeatureTile icon={ManageIcons.categories} title="Category limits" value={loading && !error ? '' : none ? 'Set a limit first' : summary} warning={!!over && !error} onPress={open} />;
  return <View onLayout={event => { setLastHeight(event.nativeEvent.layout.height); }}>
    <ManageRow icon={ManageIcons.categories} title="Monthly category limits" value={summary} warning={!!over && !error} onPress={open} />
  </View>;
}
