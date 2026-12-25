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
import { ManageIcons, ManageRow, ManageSection } from './manage-row';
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

// `monthly` is the month line; `categories(title)` is its Category limits row; `lead` and `rows` are the first
// and last Manage rows of every state (Bills; Alkansya, History), `sahod` the card under the limits. A chosen older spending plan replaces the month line
// and its categories row, as before.
export function BudgetPlans({ data, monthly, sahod, categories, lead, rows }: { data: Ledger; monthly: ReactNode; sahod?: ReactNode; lead?: ReactNode; categories?: (title: string) => ReactNode; rows?: ReactNode }) {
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
    <ManageSection>{lead}{categories?.('Category limits')}{rows}</ManageSection>
  </View>;
  const choose = (value: string) => { router.setParams({ period: value }); setHistory(false); };
  const status = selected ? <BudgetPeriodCard period={selected} data={data} /> : monthly;
  // With an active limit its own caps take the "Category limits" row, so the month's row says so.
  const manage = (ruleActive: boolean) => <>
    {!selected && categories?.(ruleActive ? 'Monthly category limits' : 'Category limits')}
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
  return <SpendingLimitsPanel data={data} periods={periods} status={status} sahod={sahod} manage={manage} lead={lead} rows={rows} />;
}
