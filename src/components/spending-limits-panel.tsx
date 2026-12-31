import { useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useSafeRouter } from '../hooks/use-safe-router';
import { useSpendingLimits } from '../hooks/use-spending-limits';
import { useCurrentDate } from '../hooks/use-current-date';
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
import { IconTile, Icons, ListRow } from './bulsa-ui';
import { FeatureTile, LimitsSection, ManageIcons, ManageRow, TileGrid } from './manage-row';
import { briefRange } from './budget-period-card';
import { LIMIT_CARD, LimitAmount } from './limit-amount';
import { EndLink } from './overview-parts';
import { SpendingProgress, SpentLine } from './monthly-limit-notice';

// Budgets layout: the active limit's status card (or `status` without one), one tile for each feature, then
// everything about spending limits: New limit beside the heading, `status`, and one card of rows.
// `status` is the month line or a chosen older plan; `manage(ruleActive)` draws the rows that belong to it.
// `tiles` and `rows` show in every state. `monthCategories` is the fourth tile until a limit brings its own caps.
export function SpendingLimitsPanel({ data, periods, status, tiles, monthCategories, manage, rows }: { data: Ledger; periods: BudgetPeriod[]; status: ReactNode; tiles?: ReactNode; monthCategories?: ReactNode; manage?: (ruleActive: boolean) => ReactNode; rows?: ReactNode }) {
  const { rules, loaded, loading, error, reload } = useSpendingLimits();
  const [list, setList] = useState(false);
  const [categories, setCategories] = useState(false);
  const today = useCurrentDate();
  const router = useSafeRouter();
  const ui = useUI();
  const active = resolveSpendingLimit(rules, periods, today);
  const rule = rules.find(item => item.id === active?.id);
  // A failed read never hides the rest: Bills, Alkansya and History stay reachable.
  if (error || !loaded) return <View style={{ gap: 16 }}>
    <ReadState loading={loading} error={error} retry={reload} />
    <TileGrid>{tiles}{monthCategories}</TileGrid>
    <LimitsSection>{manage?.(false)}{rows}</LimitsSection>
  </View>;
  let allocations: ReturnType<typeof limitAllocations> = [];
  let allocationError = '';
  if (rule) {
    try { allocations = limitAllocations(rule); }
    catch (cause) { allocationError = cause instanceof Error ? cause.message : 'Check the category limits.'; }
  }
  const summary = active && rule ? `${rule.cadence}, active` : rules.length ? `${rules.length} saved` : 'None yet';
  const open = (route: Parameters<typeof router.push>[0]) => { setList(false); setCategories(false); router.push(route); };
  const editRule = (item: SpendingLimit, section?: 'categories') => open({ pathname: '/spending-limit', params: section ? { id: item.id, edit: section } : { id: item.id } });

  return <View style={{ gap: 16 }}>
    {active && rule ? <SpendingLimitCard data={data} period={active} rule={rule} /> : status}
    <TileGrid>
      {tiles}
      {/* Category limits that apply today: the active limit's own caps. The monthly plan's row comes in `manage`. */}
      {active && rule ? <FeatureTile icon={ManageIcons.categories} title="Category limits"
        value={allocationError ? 'Check limits' : allocations.length ? `${allocations.length} set` : 'Not set'}
        onPress={() => allocations.length ? setCategories(true) : editRule(rule, 'categories')} /> : monthCategories}
    </TileGrid>
    {/* A limit for dates you choose starts here too, with Custom on the form. */}
    <LimitsSection above={active && rule && status}
      link={<EndLink chevron={false} title="New limit" accessibilityLabel="New Spending Limit" onPress={() => router.push('/spending-limit')} />}>
      <ManageRow title="Saved limits" spoken="See or edit" value={summary}
        onPress={() => rules.length ? setList(true) : router.push('/spending-limit')} />
      {manage?.(!!(active && rule))}
      {rows}
    </LimitsSection>
    {/* List popups (2026-12 redesign): white, rows flush with the popup, Close in the footer. */}
    {list && <CenteredPopup plain onClose={() => setList(false)}
      footer={<BulsaButton secondary title="Close" onPress={() => setList(false)} />}>
      <Text accessibilityRole="header" style={ui.heading}>Saved limits</Text>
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
        <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
          <Text style={[ui.body, { fontWeight: '500' }]}>{row.category}</Text>
          <SpendingProgress label={`${row.category} limit used`} spent={spent} limit={row.limitCentavos} />
          <SpentLine spent={spent} limit={row.limitCentavos} />
        </View>
      </View>;
    })}
  </View>;
}

export function SpendingLimitCard({ data, period, rule }: { data: Ledger; period: BudgetPeriod; rule: SpendingLimit }) {
  const router = useSafeRouter();
  const ui = useUI();
  const today = useCurrentDate();
  let spent: number;
  try { spent = periodSpending(data, period); }
  catch { return <Text style={ui.error}>Could not calculate spending.</Text>; }
  const remaining = period.limitCentavos - spent;
  return <View accessibilityLabel={`${rule.cadence} limit`} style={[ui.card, LIMIT_CARD.card]}>
    <View style={LIMIT_CARD.top}>
      <Text style={ui.caption}>{`${rule.cadence} · ${briefRange(period.startDate, period.endDate, today)}`}</Text>
      <LimitAmount remaining={remaining} spoken={spendingLimitStatus(remaining)} words={remaining < 0 ? 'over limit' : remaining === 0 ? 'at your limit' : 'left to spend'}
        action={{ label: 'Edit', accessibilityLabel: 'Edit Limit', onPress: () => router.push({ pathname: '/spending-limit', params: { id: rule.id } }) }} />
    </View>
    <View style={LIMIT_CARD.use}>
      <SpendingProgress spent={spent} limit={period.limitCentavos} />
      <SpentLine spent={spent} limit={period.limitCentavos} />
    </View>
  </View>;
}
