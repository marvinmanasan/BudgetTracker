import { useLocalSearchParams } from 'expo-router';
import { BulsaScreen } from '../components/bulsa-screen';
import { BackButton, ReadState } from '../components/bulsa-form';
import { SavingsForm } from '../components/savings-form';
import { useSavings } from '../hooks/use-savings';

export default function RecordSavingsScreen() {
  const { goalId } = useLocalSearchParams<{ goalId?: string }>();
  const state = useSavings();
  if (!state.data) return <BulsaScreen header={<BackButton />}><ReadState loading={state.loading} error={state.error} retry={() => void state.reload()} /></BulsaScreen>;
  const goal = goalId ? state.data.goals.find(row => row.id === goalId) : state.data.goals[0];
  if (goalId && !goal) return <BulsaScreen header={<BackButton />}><ReadState loading={state.loading} error={state.error || 'This goal is no longer available.'} retry={() => void state.reload()} /></BulsaScreen>;
  return <SavingsForm key={goal?.id ?? 'new'} contribution initial={goal} loading={state.loading} readError={state.error} retry={() => void state.reload()} />;
}
