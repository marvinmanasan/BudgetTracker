import { SavingsDeadline } from '../components/savings-deadline';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, Pressable, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { BulsaScreen } from '../components/bulsa-screen';
import { BackButton, ReadState, useUI } from '../components/bulsa-form';
import { BulsaButton } from '../components/bulsa-button';
import { HeaderDeleteButton } from '../components/header-delete-button';
import { useSavings } from '../hooks/use-savings';
import { useSaveAction } from '../hooks/use-ledger';
import { savingsSummary } from '../lib/savings-summary';
import { formatCentavos } from '../lib/money';
import { displayDate } from '../lib/display-date';
import { useState } from 'react';
import { SavingsCorrectionPopup } from '../components/savings-correction-popup';
import { deleteSavingsGoal, type SavingsContribution, type SavingsGoal } from '../storage/savings';


export default function SavingsScreen() {
  const router = useRouter();
  const { goalId } = useLocalSearchParams<{ goalId?: string }>();
  const ui = useUI();
  const { colors: C } = useBulsaTheme();
  const { data, loading, error, reload } = useSavings();
  const { busy, error: deleteError, run } = useSaveAction();
  const [correction, setCorrection] = useState<{ record: SavingsContribution; mode: 'edit' | 'delete' } | null>(null);
  const goal = data?.goals.find(row => row.id === goalId) ?? data?.goals[0];
  let summary: ReturnType<typeof savingsSummary> | null = null, calculationError = '';
  try { if (goal && data) summary = savingsSummary(goal, data.contributions); }
  catch (cause) { calculationError = cause instanceof Error ? cause.message : 'Could not calculate savings.'; }
  const canManage = !!goal && !!summary && !loading && !error;

  // Same confirmation as Edit Spending Limit. The goal and its records are copied when the
  // dialog opens, so the delete matches what the dialog described.
  function confirmDelete(target: SavingsGoal, records: SavingsContribution[]) {
    const approvedGoal = { ...target };
    const approvedRecords = records.map(record => ({ ...record }));
    const count = approvedRecords.length;
    const attached = count === 0 ? '' : count === 1 ? ' and its 1 savings record' : ` and all ${count} savings records`;
    Alert.alert('Delete savings goal?',
      `This permanently deletes ${approvedGoal.title}${attached}. Your wallet balances, income, expenses and Total Budget stay the same.`, [
        { text: 'Keep goal', style: 'cancel' },
        { text: 'Delete goal', style: 'destructive', onPress: async () => {
          if (await run(() => deleteSavingsGoal(approvedGoal, approvedRecords))) void reload();
        } },
      ]);
  }

  return <BulsaScreen header={<View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
    <BackButton disabled={busy} />
    {canManage && <HeaderDeleteButton accessibilityLabel="Delete Savings Goal" accessibilityHint="Opens a confirmation" disabled={busy}
      onPress={() => confirmDelete(goal, summary!.history)} />}
  </View>}>
    <Text style={ui.title}>Savings Goals</Text>
    <Text style={ui.caption}>Record savings separately. This does not move wallet money or change income, spending, or Total Budget.</Text>
    {!!deleteError && <Text accessibilityLiveRegion="polite" style={ui.error}>{deleteError}</Text>}
    {loading || error ? <ReadState loading={loading} error={error} retry={() => void reload()} /> : !goal ? <>
      <Text style={ui.body}>No savings goal yet.</Text><BulsaButton title="Set Savings Goal" onPress={() => router.push('/savings-goal')} />
    </> : summary ? <>
      <BulsaButton secondary title="Create a goal" onPress={() => router.push('/savings-goal')} />
      {data?.goals.length && data.goals.length > 1 ? <View style={ui.row}>
        {data.goals.map(row => <BulsaButton key={row.id} secondary selected={row.id === goal.id} title={row.title}
          onPress={() => router.setParams({ goalId: row.id })} />)}
      </View> : null}
      <View style={ui.card}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text style={[ui.heading, { flex: 1 }]}>{goal.title}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Edit Savings Goal" disabled={busy}
            onPress={() => router.push({ pathname: '/savings-goal', params: { goalId: goal.id } })}
            style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: 12, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.soft, opacity: pressed || busy ? 0.65 : 1 })}>
            <SymbolView name={{ ios: 'pencil', android: 'edit', web: 'edit' }} size={18} tintColor={C.accent} accessible={false} />
            <Text style={{ color: C.accent, fontSize: 16, fontWeight: '600' }}>Edit</Text>
          </Pressable>
        </View>
        <Text style={ui.money}>{formatCentavos(summary.savedCentavos)}</Text><Text style={ui.body}>Target: {formatCentavos(goal.targetCentavos)}</Text>
        <SavingsDeadline deadline={goal.deadline} remaining={summary.remainingCentavos} />
        <View accessible={false} style={{ height: 8, backgroundColor: C.track, borderRadius: 4, overflow: 'hidden' }}><View style={{ height: 8, backgroundColor: C.accent, width: `${summary.progress * 100}%` }} /></View>
        <Text style={ui.body}>{summary.remainingCentavos > 0 ? `${formatCentavos(summary.remainingCentavos)} to go` : summary.remainingCentavos === 0 ? 'Goal reached.' : `Goal reached. ${formatCentavos(-summary.remainingCentavos)} above target.`}</Text>
      </View>
      <BulsaButton title="Record Savings" onPress={() => router.push({ pathname: '/record-savings', params: { goalId: goal.id } })} />
      <Text style={ui.heading}>Savings History</Text>
      {!summary.history.length && <Text style={ui.body}>No savings recorded yet.</Text>}
      {summary.history.map(record => <View key={record.id} style={ui.card}><Text style={ui.heading}>{formatCentavos(record.amountCentavos)}</Text><Text style={ui.body}>{displayDate(record.date)}</Text>{!!record.note && <Text style={ui.body}>{record.note}</Text>}
        <BulsaButton secondary title="Edit Savings Record" onPress={() => setCorrection({ record, mode: 'edit' })} />
        <BulsaButton secondary title="Delete Savings Record" onPress={() => setCorrection({ record, mode: 'delete' })} />
      </View>)}
    </> : <Text style={ui.error}>{calculationError}</Text>}
    {!!correction && <SavingsCorrectionPopup record={correction.record} mode={correction.mode} onClose={() => setCorrection(null)} onSaved={() => { setCorrection(null); void reload(); }} />}
  </BulsaScreen>;
}
