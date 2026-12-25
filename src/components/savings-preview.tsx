import { SavingsDeadline } from './savings-deadline';
import { useSafeRouter } from '../hooks/use-safe-router';
import { Text, View } from 'react-native';
import { useSavings } from '../hooks/use-savings';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { savingsSummary } from '../lib/savings-summary';
import { formatCentavos, percentLabel } from '../lib/money';
import { ReadState, useUI } from './bulsa-form';
import { IconTile, Icons, InfoHint } from './bulsa-ui';
import { ManageIcons, ManageRow } from './manage-row';
import { TextLink } from './monthly-limit-notice';
import { SavingsProgress } from './savings-progress';

// row: the Savings goals row in the Budgets Manage card. Default: the full card on Overview.
export function SavingsPreview({ row = false }: { row?: boolean } = {}) {
  const router = useSafeRouter();
  const ui = useUI();
  const { colors: C } = useBulsaTheme();
  const { data, loading, error, reload } = useSavings();
  const goal = data?.goals[0];
  const open = () => router.push(goal ? '/savings' : '/savings-goal');
  // The Budgets row keeps showing during a refresh; the Overview card keeps its existing behavior.
  const readState = loading || error ? <ReadState loading={loading} error={error} retry={() => void reload()} /> : null;
  let summary: ReturnType<typeof savingsSummary> | null = null, calculationError = '';
  try { if (goal && data) summary = savingsSummary(goal, data.contributions); }
  catch (cause) { calculationError = cause instanceof Error ? cause.message : 'Could not calculate savings.'; }
  const amounts = goal && summary ? `${formatCentavos(summary.savedCentavos)} of ${formatCentavos(goal.targetCentavos)}` : '';
  if (row) return error || !data ? <ReadState loading={loading} error={error} retry={() => void reload()} /> : <ManageRow icon={ManageIcons.savings} title="Savings goals" onPress={open}
    value={amounts || (calculationError ? 'Open savings' : 'Set a goal')} />;
  // Overview card (redesign): goal name + target date + "Savings ›", "₱X of ₱Y", the bar, one hint.
  const shown = !readState && goal && summary ? { goal, summary } : null;
  return <View style={[ui.card, { gap: 14 }]}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <IconTile icon={Icons.target} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text accessibilityRole="header" style={{ fontSize: 16, lineHeight: 24, fontWeight: '600', color: C.text }}>{shown ? shown.goal.title : 'Savings Goals'}</Text>
        {shown && <SavingsDeadline deadline={shown.goal.deadline} remaining={shown.summary.remainingCentavos} />}
      </View>
      <TextLink title="Savings" accessibilityLabel={goal ? 'View Savings' : 'Set Savings Goal'} onPress={open} />
    </View>
    {readState ?? <>
      {!!calculationError && <Text style={ui.error}>{calculationError}</Text>}
      {goal && summary ? <View style={{ gap: 8 }}>
        <View accessible accessibilityLabel={`${goal.title}: ${amounts}`} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 6 }}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[ui.amountSmall, { flexShrink: 1 }]}>{formatCentavos(summary.savedCentavos)}</Text>
          <Text style={{ fontSize: 14, lineHeight: 21, color: C.muted }}>of {formatCentavos(goal.targetCentavos)}</Text>
          <Text style={{ marginLeft: 'auto', fontSize: 14, lineHeight: 21, fontWeight: '600', color: C.text }}>{percentLabel(Math.min(summary.savedCentavos, goal.targetCentavos), goal.targetCentavos)}</Text>
        </View>
        <SavingsProgress title={goal.title} savedCentavos={summary.savedCentavos} targetCentavos={goal.targetCentavos} progress={summary.progress} />
      </View> : !calculationError && <Text style={ui.caption}>Set a goal and record what you have saved.</Text>}
    </>}
    <InfoHint text="Savings don't move wallet money" />
  </View>;
}
