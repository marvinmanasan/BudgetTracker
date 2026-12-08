import { BudgetPlans } from '@/components/budget-plans';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { BulsaScreen } from '@/components/bulsa-screen';
import { ReadState, useUI } from '@/components/bulsa-form';
import { CategoryBudgetPanel } from '@/components/category-budget-panel';
import { SavingsPreview } from '@/components/savings-preview';
import { MonthlyLimitHistory } from '@/components/monthly-limit-history';
import { MonthlyLimitNotice } from '@/components/monthly-limit-notice';
import { useLedger } from '@/hooks/use-ledger';
import { monthlyTotals } from '@/lib/ledger';
import { localDate } from '@/lib/validation';
import { MonthPicker } from '@/components/month-picker';

// Layout: one status card (what you can still spend), then a short Manage list.
// See docs/changes.md.
export default function Budgets() {
  const ui = useUI();
  const [month, setMonth] = useState(() => localDate().slice(0, 7));
  // Refreshes keep the current screen (rows stay open). A failed refresh still hides old figures.
  const { data, loading, error, reload } = useLedger();
  return <BulsaScreen>
    <Text style={ui.title}>Budgets</Text>
    {error || !data ? <ReadState loading={loading} error={error} retry={() => void reload()} /> : <BudgetPlans data={data}
      monthly={nested => <View style={nested ? { gap: 12 } : [ui.card, { gap: 12 }]}>
        <MonthPicker compact bare value={month} onChange={setMonth} />
        <MonthlyLimitNotice hideSetup={nested} month={month} spent={monthlyTotals(data, month).expenseCentavos} />
      </View>}
      categories={<CategoryBudgetPanel collapsedInitially data={data} month={month} />} />}
    <SavingsPreview row />
    <MonthlyLimitHistory />
  </BulsaScreen>;
}
