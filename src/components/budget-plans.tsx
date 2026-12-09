import { useState, type ReactNode } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Text } from 'react-native';
import { useBudgetPeriods } from '../hooks/use-budget-periods';
import { activeBudgetPeriod } from '../lib/budget-periods';
import { useCurrentDate } from '../hooks/use-current-date';
import { displayDate } from '../lib/display-date';
import type { Ledger } from '../types/wallet';
import { SpendingLimitsPanel } from './spending-limits-panel';
import { BudgetPeriodCard } from './budget-period-card';
import { BulsaButton } from './bulsa-button';
import { ReadState, useUI } from './bulsa-form';
import { ManageRow } from './manage-row';

// `monthly(nested)` draws the monthly status card; `categories` is its Category Limits row.
// A selected custom plan replaces both, as before.
export function BudgetPlans({ data, monthly, categories }: { data: Ledger; monthly: (nested: boolean) => ReactNode; categories?: ReactNode }) {
  const { periods, loaded, loading, error, reload } = useBudgetPeriods();
  const { period } = useLocalSearchParams<{ period?: string }>();
  const selection = period ?? 'auto';
  const [history, setHistory] = useState(false);
  const router = useRouter();
  const ui = useUI();
  const today = useCurrentDate();
  const selected = selection === 'auto' ? activeBudgetPeriod(periods, today) : periods.find(row => row.id === selection);
  if (error || !loaded) return <ReadState loading={loading} error={error} retry={() => void reload()} />;
  const status = (nested: boolean) => <>
    {selection !== 'auto' && selection !== 'monthly' && !selected && <Text style={ui.caption}>This spending plan is no longer available. Your monthly plan is shown below.</Text>}
    {selected ? <BudgetPeriodCard period={selected} data={data} /> : monthly(nested)}
  </>;
  const manage = <>
    {!selected && categories}
    {!!periods.length && <ManageRow title="Spending Plans" summary={selected ? selected.title : 'Monthly Plan'} expanded={history} onPress={() => setHistory(value => !value)}>
      {history && <>
        <Text style={ui.caption}>Choose which plan the card above shows.</Text>
        <BulsaButton secondary selected={!selected} title="Monthly Plan" onPress={() => { router.setParams({ period: 'monthly' }); setHistory(false); }} />
        {periods.map(row => <BulsaButton key={row.id} secondary selected={selected?.id === row.id}
          title={row.title + ' · ' + displayDate(row.startDate) + ' – ' + displayDate(row.endDate) + (row.endDate < today ? ' · Ended' : row.startDate > today ? ' · Upcoming' : ' · Current')}
          onPress={() => { router.setParams({ period: row.id }); setHistory(false); }} />)}
        {/* A plan is a limit for dates you choose, so this starts the limit steps with Custom Dates picked. */}
        <BulsaButton secondary title="New Plan for Custom Dates" onPress={() => router.push({ pathname: '/spending-limit', params: { cadence: 'Custom' } })} />
      </>}
    </ManageRow>}
  </>;
  return <SpendingLimitsPanel data={data} periods={periods} status={status} manage={manage} />;
}
