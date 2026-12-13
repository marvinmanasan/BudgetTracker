import { BudgetPlans } from '@/components/budget-plans';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { BulsaScreen } from '@/components/bulsa-screen';
import { ReadState, RefreshError, useUI } from '@/components/bulsa-form';
import { CategoryBudgetPanel } from '@/components/category-budget-panel';
import { SavingsPreview } from '@/components/savings-preview';
import { MonthlyLimitHistory } from '@/components/monthly-limit-history';
import { MonthlyLimitNotice } from '@/components/monthly-limit-notice';
import { ManageSection } from '@/components/spending-limits-panel';
import { useLedger } from '@/hooks/use-ledger';
import { monthlyTotals } from '@/lib/ledger';
import { localDate } from '@/lib/validation';
import { MonthPicker } from '@/components/month-picker';

// Layout (2026-12 redesign, Budgets-Tab draft): the active limit's status card, the month line,
// one Manage card of rows, then New limit / Custom dates. See docs/changes.md.
export default function Budgets() {
  const ui = useUI();
  const [month, setMonth] = useState(() => localDate().slice(0, 7));
  // Refreshes keep the current screen (popups stay open). A failed quiet refresh keeps the figures and shows a small error line.
  const { data, loading, error, staleError, reload } = useLedger();
  const rows = <>
    <SavingsPreview row />
    <MonthlyLimitHistory />
  </>;
  return <BulsaScreen>
    <Text accessibilityRole="header" style={ui.title}>Budgets</Text>
    <RefreshError error={staleError} retry={() => void reload()} />
    {error || !data ? <View style={{ gap: 16 }}>
      <ReadState loading={loading} error={error} retry={() => void reload()} />
      <ManageSection>{rows}</ManageSection>
    </View> : <BudgetPlans data={data} rows={rows}
      monthly={<MonthlyLimitNotice month={month} spent={monthlyTotals(data, month).expenseCentavos}
        picker={<MonthPicker compact bare value={month} onChange={setMonth} />} />}
      categories={title => <CategoryBudgetPanel data={data} month={month} title={title} />} />}
  </BulsaScreen>;
}
