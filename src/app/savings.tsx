import { withInteractionSound } from '../services/feedback';
import { SavingsDeadline } from '../components/savings-deadline';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useLocalSearchParams } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { BulsaSymbol } from '../components/bulsa-symbol';
import { BulsaScreen } from '../components/bulsa-screen';
import { BackButton, ReadState, useUI } from '../components/bulsa-form';
import { BulsaButton } from '../components/bulsa-button';
import { Chip, Icons } from '../components/bulsa-ui';
import { SoftButton } from '../components/monthly-limit-notice';
import { HeaderDeleteButton } from '../components/header-delete-button';
import { ConfirmPopup } from '../components/confirm-popup';
import { useSafeRouter } from '../hooks/use-safe-router';
import { useSavings } from '../hooks/use-savings';
import { useSaveAction } from '../hooks/use-ledger';
import { savingsSummary } from '../lib/savings-summary';
import { formatCentavos, percentLabel } from '../lib/money';
import { displayDate } from '../lib/display-date';
import { useCurrentDate } from '../hooks/use-current-date';
import { useState } from 'react';
import { SavingsCorrectionPopup } from '../components/savings-correction-popup';
import { SavingsProgress } from '../components/savings-progress';
import { deleteSavingsGoal, type SavingsContribution, type SavingsGoal } from '../storage/savings';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Dec 8" for history rows; other years keep the year. */
function recordDate(iso: string, year: string) {
  const label = `${MONTHS[Number(iso.slice(5, 7)) - 1] ?? displayDate(iso)} ${Number(iso.slice(8, 10))}`;
  return iso.slice(0, 4) === year ? label : `${label}, ${iso.slice(0, 4)}`;
}

// Savings goals (Budgets-Savings draft): goal chips, the goal card, history rows, Record Savings.
export default function SavingsScreen() {
  const router = useSafeRouter();
  const { goalId } = useLocalSearchParams<{ goalId?: string }>();
  const ui = useUI();
  const { colors: C } = useBulsaTheme();
  const { data, loading, error, reload } = useSavings();
  const { busy, error: deleteError, run, clearError } = useSaveAction();
  const [correction, setCorrection] = useState<{ record: SavingsContribution; mode: 'edit' | 'delete' } | null>(null);
  // The goal and records the delete confirmation describes (copied when it opens).
  const [approved, setApproved] = useState<{ goal: SavingsGoal; records: SavingsContribution[] } | null>(null);
  const goal = data?.goals.find(row => row.id === goalId) ?? data?.goals[0];
  let summary: ReturnType<typeof savingsSummary> | null = null, calculationError = '';
  try { if (goal && data) summary = savingsSummary(goal, data.contributions); }
  catch (cause) { calculationError = cause instanceof Error ? cause.message : 'Could not calculate savings.'; }
  const canManage = !!goal && !!summary && !loading && !error;
  const year = useCurrentDate().slice(0, 4);

  // Same confirmation popup as the other deletes. The goal and its records are copied when it
  // opens, so the delete matches what the popup described.
  function confirmDelete(target: SavingsGoal, records: SavingsContribution[]) {
    clearError();
    setApproved({ goal: { ...target }, records: records.map(record => ({ ...record })) });
  }
  async function deleteGoal() {
    if (!approved) return;
    if (await run(() => deleteSavingsGoal(approved.goal, approved.records))) { setApproved(null); void reload(); }
  }
  const deleteCount = approved?.records.length ?? 0;
  const attached = deleteCount === 0 ? '' : deleteCount === 1 ? ' and its 1 savings record' : ` and all ${deleteCount} savings records`;

  const footer = loading || error ? null : !goal
    ? <BulsaButton title="Set Savings Goal" onPress={() => router.push('/savings-goal')} />
    : summary ? <BulsaButton title="Record Savings" onPress={() => router.push({ pathname: '/record-savings', params: { goalId: goal.id } })} /> : null;
  const iconButton = (label: string, icon: typeof Icons.edit, tint: string, onPress: () => void) => <Pressable accessibilityRole="button" accessibilityLabel={label}
    disabled={busy} onPress={withInteractionSound(onPress)} style={({ pressed }) => ({ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: pressed || busy ? 0.65 : 1 })}>
    <BulsaSymbol name={icon} size={20} tintColor={tint} accessible={false} />
  </Pressable>;

  return <BulsaScreen footer={footer} header={<View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
    <BackButton disabled={busy} />
    {canManage && <HeaderDeleteButton accessibilityLabel="Delete Savings Goal" accessibilityHint="Opens a confirmation" disabled={busy}
      onPress={() => confirmDelete(goal, summary!.history)} />}
  </View>}>
    <Text accessibilityRole="header" style={ui.title}>Savings goals</Text>
    {!!deleteError && !approved && <Text accessibilityLiveRegion="polite" style={ui.error}>{deleteError}</Text>}
    {loading || error ? <ReadState loading={loading} error={error} retry={() => void reload()} /> : !goal ? <>
      <Text style={ui.body}>No savings goal yet.</Text>
    </> : summary ? <>
      <View accessibilityRole="radiogroup" accessibilityLabel="Savings goals" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {data?.goals.map(row => <Chip key={row.id} label={row.title} selected={row.id === goal.id} onPress={() => router.setParams({ goalId: row.id })} />)}
        <Chip kind="add" label="New goal" accessibilityLabel="Create a goal" onPress={() => router.push('/savings-goal')} />
      </View>
      <View accessibilityLabel={`${goal.title} goal`} style={[ui.card, { gap: 16 }]}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Text style={[ui.heading, { flexShrink: 1 }]}>{goal.title}</Text>
          <SoftButton small icon={Icons.edit} title="Edit" accessibilityLabel="Edit Savings Goal" disabled={busy}
            onPress={() => router.push({ pathname: '/savings-goal', params: { goalId: goal.id } })} />
        </View>
        <View style={{ gap: 2 }}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ fontSize: 32, lineHeight: 40, fontWeight: '700', color: C.text }}>{formatCentavos(summary.savedCentavos)}</Text>
          <Text style={ui.caption}>saved of {formatCentavos(goal.targetCentavos)} · {percentLabel(Math.min(summary.savedCentavos, goal.targetCentavos), goal.targetCentavos)}</Text>
        </View>
        <SavingsProgress title={goal.title} savedCentavos={summary.savedCentavos} targetCentavos={goal.targetCentavos} progress={summary.progress} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 12, borderTopWidth: 1, borderColor: C.track }}>
          <Text style={[ui.body, { fontWeight: '600' }]}>{summary.remainingCentavos > 0 ? `${formatCentavos(summary.remainingCentavos)} to go` : summary.remainingCentavos === 0 ? 'Goal reached.' : `Goal reached. ${formatCentavos(-summary.remainingCentavos)} above target.`}</Text>
          {!!goal.deadline && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
            <BulsaSymbol name={Icons.calendar} size={16} tintColor={C.muted} accessible={false} />
            <SavingsDeadline deadline={goal.deadline} remaining={summary.remainingCentavos} />
          </View>}
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <Text accessibilityRole="header" style={ui.heading}>History</Text>
        {!summary.history.length && <Text style={ui.caption}>No savings recorded yet.</Text>}
        {summary.history.map(record => {
          const day = recordDate(record.date, year);
          return <View key={record.id} style={[ui.card, { flexDirection: 'row', alignItems: 'center', gap: 0, paddingVertical: 4, paddingRight: 6 }]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={ui.body}><Text style={{ color: C.muted }}>{day} · </Text><Text style={{ fontWeight: '600' }}>{formatCentavos(record.amountCentavos)}</Text></Text>
              {!!record.note && <Text style={ui.caption}>{record.note}</Text>}
            </View>
            {iconButton(`Edit ${day} savings`, Icons.edit, C.accent, () => setCorrection({ record, mode: 'edit' }))}
            {iconButton(`Delete ${day} savings`, Icons.trash, C.warning, () => setCorrection({ record, mode: 'delete' }))}
          </View>;
        })}
      </View>
    </> : <Text style={ui.error}>{calculationError}</Text>}
    {!!approved && <ConfirmPopup title="Delete savings goal?"
      message={`This permanently deletes ${approved.goal.title}${attached}. Your wallet balances, income, expenses and Total Budget stay the same.`}
      confirmLabel={busy ? 'Deleting…' : 'Delete Goal'} keepLabel="Keep Goal" busy={busy} error={deleteError}
      onConfirm={() => void deleteGoal()} onKeep={() => setApproved(null)} />}
    {!!correction && <SavingsCorrectionPopup record={correction.record} mode={correction.mode} onClose={() => setCorrection(null)} onSaved={() => { setCorrection(null); void reload(); }} />}
  </BulsaScreen>;
}
