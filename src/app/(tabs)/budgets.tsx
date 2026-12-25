import { BudgetPatches } from '@/components/budget-patches';
import { BudgetPlans } from '@/components/budget-plans';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { BulsaScreen } from '@/components/bulsa-screen';
import { ReadState, RefreshError, useUI } from '@/components/bulsa-form';
import { CategoryBudgetPanel } from '@/components/category-budget-panel';
import { AlkansyaManageRow, BillsManageRow, SahodCard, WarningsManageRow } from '@/components/budget-rows';
import { MonthlyLimitHistory } from '@/components/monthly-limit-history';
import { MonthlyLimitNotice } from '@/components/monthly-limit-notice';
import { ManageSection } from '@/components/manage-row';
import { useCurrentDate } from '@/hooks/use-current-date';
import { useLedger } from '@/hooks/use-ledger';
import { monthlyTotals } from '@/lib/ledger';
import { MonthPicker } from '@/components/month-picker';

// Layout (2026-12 redesign, Budgets-Tab draft): the active limit's status card, the month line, Until sahod,
// one Manage card of rows, then New limit / Custom dates, then the newest patches. See docs/changes.md.
export default function Budgets() {
  const ui = useUI();
  // null follows the current month, also when a new one starts while Bulsa stays open.
  const currentMonth = useCurrentDate().slice(0, 7);
  const [chosen, setChosen] = useState<string | null>(null);
  const month = chosen ?? currentMonth;
  // Refreshes keep the current screen (popups stay open). A failed quiet refresh keeps the figures and shows a small error line.
  const { data, loading, error, staleError, reload } = useLedger();
  const rows = <>
    <WarningsManageRow />
    <AlkansyaManageRow />
    <MonthlyLimitHistory />
  </>;
  return <BulsaScreen>
    <Text accessibilityRole="header" style={ui.title}>Budgets</Text>
    <RefreshError error={staleError} retry={() => void reload()} />
    {error || !data ? <View style={{ gap: 16 }}>
      <ReadState loading={loading} error={error} retry={() => void reload()} />
      <ManageSection><BillsManageRow />{rows}</ManageSection>
    </View> : <BudgetPlans data={data} sahod={<SahodCard />} lead={<BillsManageRow />} rows={rows}
      monthly={<MonthlyLimitNotice month={month} spent={monthlyTotals(data, month).expenseCentavos}
        picker={<MonthPicker compact bare value={month} onChange={next => setChosen(next === currentMonth ? null : next)} />} />}
      categories={title => <CategoryBudgetPanel data={data} month={month} title={title} />} />}
    <BudgetPatches />
  </BulsaScreen>;
}
