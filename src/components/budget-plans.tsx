import { withInteractionSound } from '../services/feedback';
import { useState, type ReactNode } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useBudgetPeriods } from '../hooks/use-budget-periods';
import { activeBudgetPeriod } from '../lib/budget-periods';
import { useCurrentDate } from '../hooks/use-current-date';
import { displayDate } from '../lib/display-date';
import type { Ledger } from '../types/wallet';
import { SpendingLimitsPanel } from './spending-limits-panel';
import { BudgetPeriodCard } from './budget-period-card';
import { ReadState, useUI } from './bulsa-form';
import { CenteredPopup } from './centered-popup';
import { BulsaButton } from './bulsa-button';
import { BulsaSymbol } from './bulsa-symbol';
import { IconTile, Icons, type SymbolName } from './bulsa-ui';
import { LimitsSection, ManageIcons, ManageRow, TileGrid } from './manage-row';
import { useBulsaLook } from '../hooks/use-bulsa-theme';

/**
 * One choice in the Spending plans popup (Popup-PlanHistory draft): icon tile, name, dates and status
 * underneath, and a check on the plan being shown. Rows wrap their text, never their check.
 */
function PlanChoice({ icon, title, subtitle, selected, onPress, last = false }: { icon: SymbolName; title: string; subtitle?: string; selected: boolean; onPress: () => void; last?: boolean }) {
  const { colors: C } = useBulsaLook();
  return <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={[title, subtitle].filter(Boolean).join(', ')} onPress={withInteractionSound(onPress)}
    style={({ pressed }) => ({ minHeight: 64, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: last ? 0 : 1, borderColor: C.track, opacity: pressed ? 0.75 : 1 })}>
    <IconTile icon={icon} />
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text style={{ fontSize: 16, lineHeight: 24, fontWeight: '600', color: C.text }}>{title}</Text>
      {!!subtitle && <Text style={{ fontSize: 14, lineHeight: 20, color: C.muted }}>{subtitle}</Text>}
    </View>
    <View style={{ width: 20, alignItems: 'center' }}>{selected && <BulsaSymbol name={Icons.check} size={20} tintColor={C.accent} accessible={false} />}</View>
  </Pressable>;
}

// `monthly` is the month line; `categories(tile)` its Category limits, as a tile or as a row; `tiles` and `rows` show in every state.
// A chosen older spending plan replaces the month line.
export function BudgetPlans({ data, monthly, tiles, categories, rows }: { data: Ledger; monthly: ReactNode; tiles?: ReactNode; categories?: (tile: boolean) => ReactNode; rows?: ReactNode }) {
  const { periods, loaded, loading, error, reload } = useBudgetPeriods();
  const { period } = useLocalSearchParams<{ period?: string }>();
  // A plan that no longer exists (for example, just deleted) shows the plan for today instead.
  const selection = period && (period === 'monthly' || periods.some(row => row.id === period)) ? period : 'auto';
  const [history, setHistory] = useState(false);
  const router = useRouter();
  const ui = useUI();
  const today = useCurrentDate();
  const selected = selection === 'auto' ? activeBudgetPeriod(periods, today) : periods.find(row => row.id === selection);
  if (error || !loaded) return <View style={{ gap: 16 }}>
    <ReadState loading={loading} error={error} retry={() => void reload()} />
    <TileGrid>{tiles}{categories?.(true)}</TileGrid>
    <LimitsSection>{rows}</LimitsSection>
  </View>;
  const choose = (value: string) => { router.setParams({ period: value }); setHistory(false); };
  const status = selected ? <BudgetPeriodCard period={selected} data={data} /> : monthly;
  // An active limit's own caps take the Category limits tile, so the month's get a row.
  const manage = (ruleActive: boolean) => <>
    {ruleActive && !selected && categories?.(false)}
    {!!periods.length && <ManageRow icon={ManageIcons.plans} title="Spending plans" value={selected ? selected.title : 'Monthly plan'} onPress={() => setHistory(true)} />}
    {history && <CenteredPopup plain onClose={() => setHistory(false)}
      footer={<BulsaButton secondary title="Close" onPress={() => setHistory(false)} />}>
      <Text accessibilityRole="header" style={ui.heading}>Spending plans</Text>
      <View accessibilityRole="radiogroup">
        <PlanChoice icon={Icons.repeat} title="Monthly plan" selected={!selected} onPress={() => choose('monthly')} />
        {periods.map((row, index) => <PlanChoice key={row.id} icon={Icons.calendar} selected={selected?.id === row.id} last={index === periods.length - 1}
          title={row.title}
          subtitle={displayDate(row.startDate) + ' – ' + displayDate(row.endDate) + (row.endDate < today ? ' · Ended' : row.startDate > today ? ' · Upcoming' : ' · Current')}
          onPress={() => choose(row.id)} />)}
      </View>
    </CenteredPopup>}
  </>;
  return <SpendingLimitsPanel data={data} periods={periods} status={status} tiles={tiles} monthCategories={categories?.(true)} manage={manage} rows={rows} />;
}
