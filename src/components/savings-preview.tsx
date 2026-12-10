import { SavingsDeadline } from './savings-deadline';
import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { useSavings } from '../hooks/use-savings';
import { savingsSummary } from '../lib/savings-summary';
import { formatCentavos } from '../lib/money';
import { BulsaButton } from './bulsa-button';
import { ReadState, useUI } from './bulsa-form';
import { Icons, ListRow } from './bulsa-ui';
import { SavingsProgress } from './savings-progress';

// row: the Savings goals row in the Budgets Manage card. Default: the full card on Overview.
export function SavingsPreview({ row = false }: { row?: boolean } = {}) {
  const router = useRouter();
  const ui = useUI();
  const { data, loading, error, reload } = useSavings();
  const goal = data?.goals[0];
  const open = () => router.push(goal ? '/savings' : '/savings-goal');
  // The Budgets row keeps showing during a refresh; the Overview card keeps its existing behavior.
  const readState = loading || error ? <ReadState loading={loading} error={error} retry={() => void reload()} /> : null;
  let summary: ReturnType<typeof savingsSummary> | null = null, calculationError = '';
  try { if (goal && data) summary = savingsSummary(goal, data.contributions); }
  catch (cause) { calculationError = cause instanceof Error ? cause.message : 'Could not calculate savings.'; }
  const amounts = goal && summary ? `${formatCentavos(summary.savedCentavos)} of ${formatCentavos(goal.targetCentavos)}` : '';
  if (row) return error || !data ? <ReadState loading={loading} error={error} retry={() => void reload()} /> : <ListRow icon={Icons.target} title="Savings goals" onPress={open}
    value={amounts || (calculationError ? 'Open savings' : 'Set a goal')} />;
  return <View style={ui.card}>
    <Text style={ui.heading}>Savings Goals</Text>
    {readState ?? <>
      {!!calculationError && <Text style={ui.error}>{calculationError}</Text>}
      <Text style={ui.body}>{goal && summary ? `${goal.title}: ${amounts}` : 'Set a goal and record what you have saved.'}</Text>
      {goal && summary && <SavingsDeadline deadline={goal.deadline} remaining={summary.remainingCentavos} />}
      {goal && summary && <SavingsProgress title={goal.title} savedCentavos={summary.savedCentavos} targetCentavos={goal.targetCentavos} progress={summary.progress} />}
      <BulsaButton secondary title={goal ? 'View Savings' : 'Set Savings Goal'} onPress={open} />
    </>}
    <Text style={ui.caption}>Savings records are separate. They do not move money or reduce Total Budget.</Text>
  </View>;
}
