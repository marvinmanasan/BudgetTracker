import { useLocalSearchParams } from 'expo-router';
import { BulsaScreen } from '../components/bulsa-screen';
import { ReadState } from '../components/bulsa-form';
import { ScreenTop } from '../components/screen-top';
import { SavingsForm } from '../components/savings-form';
import { useSavings } from '../hooks/use-savings';

export default function SavingsGoalScreen() {
  const { goalId } = useLocalSearchParams<{ goalId?: string }>();
  const state = useSavings();
  if (!state.data) return <BulsaScreen header={<ScreenTop title={goalId ? 'Edit goal' : 'New goal'} />}><ReadState loading={state.loading} error={state.error} retry={() => void state.reload()} /></BulsaScreen>;
  const goal = goalId ? state.data.goals.find(row => row.id === goalId) : undefined;
  if (goalId && !goal) return <BulsaScreen header={<ScreenTop title={goalId ? 'Edit goal' : 'New goal'} />}><ReadState loading={state.loading} error={state.error || 'This goal is no longer available.'} retry={() => void state.reload()} /></BulsaScreen>;
  return <SavingsForm key={goal?.id ?? 'new'} initial={goal} loading={state.loading} readError={state.error} retry={() => void state.reload()} />;
}
