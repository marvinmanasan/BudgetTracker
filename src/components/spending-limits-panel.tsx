import { useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useSafeRouter } from '../hooks/use-safe-router';
import { useSpendingLimits } from '../hooks/use-spending-limits';
import { useCurrentDate } from '../hooks/use-current-date';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useCategoryIcons } from '../hooks/use-category-icons';
import { periodSpending, type BudgetPeriod } from '../lib/budget-periods';
import { limitCategory } from '../lib/choices';
import { displayDate } from '../lib/display-date';
import { spendingLimitStatus } from '../lib/money';
import { limitAllocations, resolveSpendingLimit, type SpendingLimit } from '../lib/spending-limits';
import type { Ledger } from '../types/wallet';
import { ReadState, useUI } from './bulsa-form';
import { BulsaButton } from './bulsa-button';
import { CenteredPopup } from './centered-popup';
import { IconTile, Icons, ListRow, type SymbolName } from './bulsa-ui';
import { CadencePill, StatusAmount, briefRange } from './budget-period-card';
import { SoftButton, SpendingProgress, SpentLine, TextLink } from './monthly-limit-notice';

export const ManageIcons = {
  limits: { ios: 'gauge', android: 'speed', web: 'speed' } as SymbolName,
  categories: { ios: 'tag', android: 'sell', web: 'sell' } as SymbolName,
};

/**
 * The one white Manage card: rows from several components sit inside it. Each ListRow draws a
 * divider under itself; the -1 margin tucks the last divider under the card's clipped edge.
 */
export function ManageCard({ children }: { children: ReactNode }) {
  const { colors: C } = useBulsaTheme();
  return <View style={{ backgroundColor: C.surface, borderRadius: 20, paddingHorizontal: 16, overflow: 'hidden' }}>
    <View style={{ marginBottom: -1 }}>{children}</View>
  </View>;
}

export function ManageSection({ children }: { children: ReactNode }) {
  const ui = useUI();
  return <>
    <Text accessibilityRole="header" style={[ui.heading, { marginTop: 8 }]}>Manage</Text>
    <ManageCard>{children}</ManageCard>
  </>;
}

// Budgets layout (2026-12 redesign): the active limit's status card, the month line (`status`),
// then one Manage card of rows, then New limit / Custom dates.
// `status` is the month line or a chosen older plan; `manage(ruleActive)` draws the rows that belong to it;
// `rows` are the rows every state shows (Savings goals, History).
export function SpendingLimitsPanel({ data, periods, status, manage, rows }: { data: Ledger; periods: BudgetPeriod[]; status: ReactNode; manage?: (ruleActive: boolean) => ReactNode; rows?: ReactNode }) {
  const { rules, loaded, loading, error, reload } = useSpendingLimits();
  const [list, setList] = useState(false);
  const [categories, setCategories] = useState(false);
  const today = useCurrentDate();
  const router = useSafeRouter();
  const ui = useUI();
  const active = resolveSpendingLimit(rules, periods, today);
  const rule = rules.find(item => item.id === active?.id);
  // Spending limits never hide the rest of Manage: a failed read keeps Savings and History reachable.
  if (error || !loaded) return <View style={{ gap: 16 }}>
    <ReadState loading={loading} error={error} retry={reload} />
    <ManageSection>{manage?.(false)}{rows}</ManageSection>
  </View>;
  let allocations: ReturnType<typeof limitAllocations> = [];
  let allocationError = '';
  if (rule) {
    try { allocations = limitAllocations(rule); }
    catch (cause) { allocationError = cause instanceof Error ? cause.message : 'Check the category limits.'; }
  }
  const summary = active && rule ? `${rule.cadence} active` : rules.length ? `${rules.length} saved` : 'None yet';
  const open = (route: Parameters<typeof router.push>[0]) => { setList(false); setCategories(false); router.push(route); };
  const editRule = (item: SpendingLimit, section?: 'categories') => open({ pathname: '/spending-limit', params: section ? { id: item.id, edit: section } : { id: item.id } });

  return <View style={{ gap: 16 }}>
    {active && rule && <SpendingLimitCard data={data} period={active} rule={rule} />}
    {status}
    <ManageSection>
      <ListRow icon={ManageIcons.limits} title="Spending limits" value={summary}
        onPress={() => rules.length ? setList(true) : router.push('/spending-limit')} />
      {/* Category limits that apply today: the active limit's own caps. The monthly plan's row comes in `manage`. */}
      {active && rule && <ListRow icon={ManageIcons.categories} title="Category limits"
        value={allocationError ? 'Check limits' : allocations.length ? `${allocations.length} set` : 'Not set'}
        onPress={() => allocations.length ? setCategories(true) : editRule(rule, 'categories')} />}
      {manage?.(!!(active && rule))}
      {rows}
    </ManageSection>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      <SoftButton style={{ flexGrow: 1, flexBasis: 140 }} icon={Icons.plus} title="New limit" accessibilityLabel="New Spending Limit" onPress={() => router.push('/spending-limit')} />
      {/* A plan is a limit for dates you choose, so this starts the limit form with Custom picked. */}
      <SoftButton style={{ flexGrow: 1, flexBasis: 140 }} icon={Icons.calendar} title="Custom dates" accessibilityLabel="New Plan for Custom Dates"
        onPress={() => router.push({ pathname: '/spending-limit', params: { cadence: 'Custom' } })} />
    </View>
    {/* List popups (2026-12 redesign): white, rows flush with the popup, Close in the footer. */}
    {list && <CenteredPopup plain onClose={() => setList(false)}
      footer={<BulsaButton secondary title="Close" onPress={() => setList(false)} />}>
      <Text accessibilityRole="header" style={ui.heading}>Spending limits</Text>
      <View>
        {rules.map((item, index) => <ListRow key={item.id} icon={item.cadence === 'Custom' ? Icons.calendar : Icons.repeat}
          title={item.cadence + (item.id === rule?.id ? ' · active' : '')}
          subtitle={displayDate(item.startDate) + (item.endDate ? ' – ' + displayDate(item.endDate) : '')}
          accessibilityLabel={`Edit ${item.cadence} limit from ${displayDate(item.startDate)}`}
          last={index === rules.length - 1}
          onPress={() => editRule(item)} />)}
      </View>
    </CenteredPopup>}
    {categories && active && rule && <CenteredPopup plain onClose={() => setCategories(false)}
      footer={<>
        <BulsaButton title="Edit Category Limits" onPress={() => editRule(rule, 'categories')} />
        <BulsaButton secondary title="Close" onPress={() => setCategories(false)} />
      </>}>
      <Text accessibilityRole="header" style={ui.heading}>Category limits</Text>
      <RuleCategories data={data} period={active} allocations={allocations} />
    </CenteredPopup>}
  </View>;
}

/** The active limit's category caps with their spending in the current window. */
function RuleCategories({ data, period, allocations }: { data: Ledger; period: BudgetPeriod; allocations: { category: string; limitCentavos: number }[] }) {
  const ui = useUI();
  const { symbolFor, renames } = useCategoryIcons();
  // A long custom range can hold more spending than a safe amount; formatting that would crash.
  try { periodSpending(data, period); }
  catch { return <Text style={ui.error}>Could not calculate spending.</Text>; }
  const limited = new Set(allocations.map(row => row.category));
  const totals = new Map<string, number>();
  for (const entry of data.transactions) {
    if (entry.type === 'expense' && entry.date >= period.startDate && entry.date <= period.endDate) {
      const category = limitCategory(entry.category, limited, renames);
      totals.set(category, (totals.get(category) ?? 0) + entry.amountCentavos);
    }
  }
  return <View style={{ gap: 16 }}>
    {allocations.map(row => {
      const spent = totals.get(row.category) ?? 0;
      return <View key={row.category} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconTile icon={symbolFor(row.category)} />
        <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
            <Text style={[ui.body, { fontWeight: '500', flexShrink: 1 }]}>{row.category}</Text>
          </View>
          <SpendingProgress spent={spent} limit={row.limitCentavos} />
          <SpentLine spent={spent} limit={row.limitCentavos} />
        </View>
      </View>;
    })}
  </View>;
}

export function SpendingLimitCard({ data, period, rule, compact = false }: {
  data: Ledger; period: BudgetPeriod; rule: SpendingLimit; compact?: boolean;
}) {
  const router = useSafeRouter();
  const ui = useUI();
  const today = useCurrentDate();
  let spent: number;
  try { spent = periodSpending(data, period); }
  catch { return <Text style={ui.error}>Could not calculate spending.</Text>; }
  const remaining = period.limitCentavos - spent;
  const status = spendingLimitStatus(remaining);
  // Overview: the same status card, with a "Budgets ›" link in place of Edit.
  if (compact) return <View accessibilityLabel={`${rule.cadence} limit`} style={[ui.card, { gap: 14 }]}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <CadencePill icon={rule.cadence === 'Custom' ? Icons.calendar : Icons.repeat} label={`${rule.cadence} · ${briefRange(period.startDate, period.endDate, today)}`} />
      <TextLink title="Budgets" accessibilityLabel="View Spending Limits" onPress={() => router.push('/budgets')} />
    </View>
    <StatusAmount remaining={remaining} accessibilityLabel={status}
      caption={remaining < 0 ? 'over limit' : remaining === 0 ? 'at your limit' : 'left to spend'} />
    <View style={{ gap: 8 }}>
      <SpendingProgress spent={spent} limit={period.limitCentavos} />
      <SpentLine spent={spent} limit={period.limitCentavos} />
    </View>
  </View>;
  return <View accessibilityLabel={`${rule.cadence} limit`} style={[ui.card, { gap: 14 }]}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <CadencePill icon={rule.cadence === 'Custom' ? Icons.calendar : Icons.repeat} label={`${rule.cadence} · ${briefRange(period.startDate, period.endDate, today)}`} />
      <SoftButton small icon={Icons.edit} title="Edit" accessibilityLabel="Edit Limit" onPress={() => router.push({ pathname: '/spending-limit', params: { id: rule.id } })} />
    </View>
    <StatusAmount remaining={remaining} accessibilityLabel={status}
      caption={remaining < 0 ? 'over limit' : remaining === 0 ? 'at your limit' : 'left to spend'} />
    <View style={{ gap: 8 }}>
      <SpendingProgress spent={spent} limit={period.limitCentavos} />
      <SpentLine spent={spent} limit={period.limitCentavos} />
    </View>
  </View>;
}
