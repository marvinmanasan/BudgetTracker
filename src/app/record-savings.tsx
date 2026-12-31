import { useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';
import { BulsaScreen } from '../components/bulsa-screen';
import { BulsaButton } from '../components/bulsa-button';
import { ReadState, useUI } from '../components/bulsa-form';
import { ScreenTop } from '../components/screen-top';
import { SavingsForm } from '../components/savings-form';
import { openAgain, useSavingsTaps } from '../hooks/savings-undo';
import { useSafeRouter } from '../hooks/use-safe-router';
import { useSavings } from '../hooks/use-savings';
import { firstGoal } from '../lib/savings-screen';
import type { SavingsGoal } from '../storage/savings';

export default function RecordSavingsScreen() {
  const { goalId } = useLocalSearchParams<{ goalId?: string }>();
  const state = useSavings();
  if (!state.data) return <BulsaScreen header={<ScreenTop title="Record savings" />}><ReadState loading={state.loading} error={state.error} retry={() => void state.reload()} /></BulsaScreen>;
  const goal = goalId ? state.data.goals.find(row => row.id === goalId) : firstGoal(state.data.goals, state.data.contributions) ?? undefined;
  if (goalId && !goal) return <BulsaScreen header={<ScreenTop title="Record savings" />}><ReadState loading={state.loading} error={state.error || 'This goal is no longer available.'} retry={() => void state.reload()} /></BulsaScreen>;
  if (goal && (goal.brokenOn || (goal.kind === 'ipon' && goal.plan !== 'any'))) return <Closed goal={goal} />;
  return <SavingsForm key={goal?.id ?? 'new'} contribution initial={goal} loading={state.loading} readError={state.error} retry={() => void state.reload()} />;
}

/** A goal that takes no typed amount: a broken alkansya until it is opened again, or an ipon with a set amount, which is paid week by week. */
function Closed({ goal }: { goal: SavingsGoal }) {
  const ui = useUI();
  const router = useSafeRouter();
  const { error } = useSavingsTaps();
  return <BulsaScreen header={<ScreenTop title={goal.title} />} footer={goal.brokenOn ? <BulsaButton title="Open It Again" onPress={() => void openAgain(goal.id)} />
    : <BulsaButton title="Go to the Card" onPress={() => router.replace({ pathname: '/savings', params: { goalId: goal.id } })} />}>
    <Text style={ui.body}>{goal.brokenOn ? 'This alkansya is broken open. Open it again to record savings.' : 'Punch the card to save for the next week.'}</Text>
    {error?.goalId === goal.id && <Text accessibilityLiveRegion="polite" style={ui.error}>{error.text}</Text>}
  </BulsaScreen>;
}
