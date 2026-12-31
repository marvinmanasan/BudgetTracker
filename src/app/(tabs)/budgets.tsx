import { BudgetPatches } from '@/components/budget-patches';
import { BudgetPlans } from '@/components/budget-plans';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { BulsaScreen } from '@/components/bulsa-screen';
import { ReadState, RefreshError, useUI } from '@/components/bulsa-form';
import { CategoryBudgetPanel } from '@/components/category-budget-panel';
import { AlkansyaTile, BillsTile, SahodTile, WarningsManageRow } from '@/components/budget-rows';
import { MonthlyLimitHistory } from '@/components/monthly-limit-history';
import { MonthlyLimitNotice } from '@/components/monthly-limit-notice';
import { LimitsSection, TileGrid } from '@/components/manage-row';
import { displayText } from '@/constants/type';
import { useBulsaLook } from '@/hooks/use-bulsa-theme';
import { useCurrentDate } from '@/hooks/use-current-date';
import { useLedger } from '@/hooks/use-ledger';
import { monthlyTotals } from '@/lib/ledger';
import { MonthPicker } from '@/components/month-picker';

// Layout: the active limit's status card, a tile for each feature, everything about spending limits,
// then patches and fabrics. See docs/changes.md.
export default function Budgets() {
  const ui = useUI(), { colors } = useBulsaLook();
  // null follows the current month, also when a new one starts while Bulsa stays open.
  const currentMonth = useCurrentDate().slice(0, 7);
  const [chosen, setChosen] = useState<string | null>(null);
  const month = chosen ?? currentMonth;
  // Refreshes keep the current screen (popups stay open). A failed quiet refresh keeps the figures and shows a small error line.
  const { data, loading, error, staleError, reload } = useLedger();
  const rows = <>
    <WarningsManageRow />
    <MonthlyLimitHistory />
  </>;
  const tiles = <>
    <BillsTile />
    <AlkansyaTile />
    <SahodTile />
  </>;
  return <BulsaScreen>
    <Text accessibilityRole="header" style={[ui.title, displayText(colors, 32, 40)]}>Budgets</Text>
    <RefreshError error={staleError} retry={() => void reload()} />
    {error || !data ? <View style={{ gap: 16 }}>
      <ReadState loading={loading} error={error} retry={() => void reload()} />
      <TileGrid>{tiles}</TileGrid>
      <LimitsSection>{rows}</LimitsSection>
    </View> : <BudgetPlans data={data} tiles={tiles} rows={rows}
      monthly={<MonthlyLimitNotice month={month} spent={monthlyTotals(data, month).expenseCentavos}
        picker={<MonthPicker compact bare value={month} onChange={next => setChosen(next === currentMonth ? null : next)} />} />}
      categories={tile => <CategoryBudgetPanel data={data} month={month} tile={tile} />} />}
    <BudgetPatches />
  </BulsaScreen>;
}
