import { useState, type ReactNode } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { useBudgetPeriods } from '../hooks/use-budget-periods';
import { activeBudgetPeriod } from '../lib/budget-periods';
import { useCurrentDate } from '../hooks/use-current-date';
import { displayDate } from '../lib/display-date';
import type { Ledger } from '../types/wallet';
import { ManageSection, SpendingLimitsPanel } from './spending-limits-panel';
import { BudgetPeriodCard } from './budget-period-card';
import { ReadState, useUI } from './bulsa-form';
import { CenteredPopup } from './centered-popup';
import { Chip, Icons, ListRow } from './bulsa-ui';

// `monthly` is the month line; `categories(title)` is its Category limits row; `rows` are the Manage rows
// every state keeps (Savings goals, History). A chosen older spending plan replaces the month line
// and its categories row, as before.
export function BudgetPlans({ data, monthly, categories, rows }: { data: Ledger; monthly: ReactNode; categories?: (title: string) => ReactNode; rows?: ReactNode }) {
  const { periods, loaded, loading, error, reload } = useBudgetPeriods();
  const { period } = useLocalSearchParams<{ period?: string }>();
  const selection = period ?? 'auto';
  const [history, setHistory] = useState(false);
  const router = useRouter();
  const ui = useUI();
  const today = useCurrentDate();
  const selected = selection === 'auto' ? activeBudgetPeriod(periods, today) : periods.find(row => row.id === selection);
  if (error || !loaded) return <View style={{ gap: 16 }}>
    <ReadState loading={loading} error={error} retry={() => void reload()} />
    <ManageSection>{categories?.('Category limits')}{rows}</ManageSection>
  </View>;
  const choose = (value: string) => { router.setParams({ period: value }); setHistory(false); };
  const status = <>
    {selection !== 'auto' && selection !== 'monthly' && !selected && <Text style={ui.caption}>This plan is gone. Showing your month.</Text>}
    {selected ? <BudgetPeriodCard period={selected} data={data} /> : monthly}
  </>;
  // With an active limit its own caps take the "Category limits" row, so the month's row says so.
  const manage = (ruleActive: boolean) => <>
    {!selected && categories?.(ruleActive ? 'Monthly category limits' : 'Category limits')}
    {!!periods.length && <ListRow icon={Icons.calendar} title="Spending plans" value={selected ? selected.title : 'Monthly plan'} onPress={() => setHistory(true)} />}
    {history && <CenteredPopup onClose={() => setHistory(false)}>
      <Text accessibilityRole="header" style={ui.heading}>Spending plans</Text>
      <Chip label="Monthly plan" selected={!selected} onPress={() => choose('monthly')} />
      {periods.map(row => <Chip key={row.id} selected={selected?.id === row.id}
        label={row.title + ' · ' + displayDate(row.startDate) + ' – ' + displayDate(row.endDate) + (row.endDate < today ? ' · Ended' : row.startDate > today ? ' · Upcoming' : ' · Current')}
        onPress={() => choose(row.id)} />)}
    </CenteredPopup>}
  </>;
  return <SpendingLimitsPanel data={data} periods={periods} status={status} manage={manage} rows={rows} />;
}
