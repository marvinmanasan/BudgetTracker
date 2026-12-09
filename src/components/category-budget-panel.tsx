import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import type { Ledger } from '../types/wallet';
import { useCategoryPlan } from '../hooks/use-category-plan';
import { categoryBudgetSummary } from '../lib/category-budgets';
import { formatCentavos, spendingLimitStatus } from '../lib/money';

import { ReadState, useUI } from './bulsa-form';
import { BulsaButton } from './bulsa-button';
import { ManageRow } from './manage-row';
import { SpendingProgress } from './monthly-limit-notice';

export function CategoryBudgetPanel({ data, month, collapsedInitially = false }: { data: Ledger; month: string; collapsedInitially?: boolean }) {
  const [expanded, setExpanded] = useState(!collapsedInitially);
  const [lastHeight, setLastHeight] = useState(0);
  const router = useRouter();
  const ui = useUI();
  const { plan, loading: hookLoading, error, reload, resolved } = useCategoryPlan(month);
  // Only a new month counts as loading; a refresh of the same month keeps the rows on screen.
  const loading = hookLoading && (resolved !== month || !plan);
  const result = useMemo(() => {
    if (loading || !plan || plan.limitCentavos === null) return null;
    try { return { summary: categoryBudgetSummary(data, month, plan.limitCentavos, plan.allocations), error: '' }; }
    catch (cause) { return { summary: null, error: cause instanceof Error ? cause.message : 'Could not calculate category spending.' }; }
  }, [data, month, plan, loading]);
  if (loading && !error) return <View accessibilityLabel="Updating category limits" accessibilityState={{ busy: true }} style={{ minHeight: lastHeight }} />;
  if (!loading && !error && (!plan || plan.limitCentavos === null)) return null;
  const over = result?.summary?.buckets.filter(bucket => bucket.status === 'over').length ?? 0;
  const count = plan?.allocations.length ?? 0;
  const summary = error ? 'Could Not Load' : over ? `${over} Over Limit` : count ? `${count} Set` : 'Not Set';
  const content = loading || error ? <ReadState loading={loading} error={error} retry={() => void reload()} /> : !expanded || !plan || plan.limitCentavos === null ? null : <>
    <BulsaButton secondary title={plan.allocations.length ? 'Edit Category Limits' : 'Set Category Limits'} onPress={() => router.push({ pathname: '/category-limits', params: { month } })} />
    {!!result?.error && <Text style={ui.error}>{result.error}</Text>}
    {result?.summary?.buckets.map(bucket => <View key={bucket.category} style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
        <Text style={[ui.body, { fontWeight: '600' }]}>{bucket.category}</Text>
        <Text style={bucket.status === 'over' ? ui.error : ui.caption}>{spendingLimitStatus(bucket.remainingCentavos)}</Text>
      </View>
      <SpendingProgress spent={bucket.spentCentavos} limit={bucket.limitCentavos} />
      <Text style={ui.caption}>{formatCentavos(bucket.spentCentavos)} spent of {formatCentavos(bucket.limitCentavos)}</Text>
    </View>)}
  </>;
  return <View onLayout={event => { setLastHeight(event.nativeEvent.layout.height); }} style={{ gap: 12 }}>
    {collapsedInitially ? <ManageRow title="Category Limits" summary={summary} expanded={expanded} onPress={() => setExpanded(value => !value)}>
      {expanded && content}
    </ManageRow> : <>
      <Text style={ui.heading}>Category Limits</Text>
      {content}
    </>}
  </View>;
}
