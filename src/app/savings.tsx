import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, Text, View, type ScrollView } from 'react-native';
import { Alkansya, ALKANSYA, BrokenAlkansya, MiniAlkansya } from '../components/alkansya';
import { AlkansyaAmount } from '../components/alkansya-amount';
import { AlkansyaCoins } from '../components/alkansya-coins';
import { BulsaButton } from '../components/bulsa-button';
import { BackButton, ReadState, useUI } from '../components/bulsa-form';
import { BulsaScreen } from '../components/bulsa-screen';
import { BulsaSymbol } from '../components/bulsa-symbol';
import { Icons } from '../components/bulsa-ui';
import { ConfirmPopup } from '../components/confirm-popup';
import { HeaderDeleteButton } from '../components/header-delete-button';
import { IponCard } from '../components/ipon-card';
import { SoftButton } from '../components/monthly-limit-notice';
import { SelectionFade } from '../components/motion-views';
import { SavingsCorrectionPopup } from '../components/savings-correction-popup';
import { SavingsDeadline } from '../components/savings-deadline';
import { SavingsHistory } from '../components/savings-history';
import { showSaved } from '../hooks/daily-store';
import { breakOpen, clearSavingsError, dropCoin, openAgain, punchWeek, startIponCard, useSavingsTaps } from '../hooks/savings-undo';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useCurrentDate } from '../hooks/use-current-date';
import { useSaveAction } from '../hooks/use-ledger';
import { useResponsive } from '../hooks/use-responsive';
import { useSafeRouter } from '../hooks/use-safe-router';
import { savingsResource, useSavings } from '../hooks/use-savings';
import { alkansya, shortPesos } from '../lib/alkansya';
import { percentLabel } from '../lib/money';
import { savingsSummary } from '../lib/savings-summary';
import { firstGoal, savingsLists, shortDate } from '../lib/savings-screen';
import { withInteractionSound } from '../services/feedback';
import { deleteSavingsGoalWithState, type SavingsContribution, type SavingsGoal } from '../storage/savings';

const attempt = <T,>(work: () => T): { value: T | null; error: string } => {
  try { return { value: work(), error: '' }; }
  catch (cause) { return { value: null, error: cause instanceof Error ? cause.message : 'Could not calculate savings.' }; }
};

// Savings: the goals, one bamboo alkansya that fills with coins, its records, the 52-week ipon and
// the finished goals. Amounts are always real here.
export default function SavingsScreen() {
  const router = useSafeRouter();
  const { goalId } = useLocalSearchParams<{ goalId?: string }>();
  const ui = useUI();
  const { colors: C, dark } = useBulsaLook();
  const { contentWidth, fontScale } = useResponsive();
  const { data, loading, error, reload } = useSavings();
  const { busy, error: deleteError, run, clearError } = useSaveAction();
  const taps = useSavingsTaps();
  const today = useCurrentDate();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [correction, setCorrection] = useState<{ record: SavingsContribution; mode: 'edit' | 'delete' } | null>(null);
  // The goal and records the delete confirmation describes (copied when it opens).
  const [approved, setApproved] = useState<{ goal: SavingsGoal; records: SavingsContribution[] } | null>(null);
  // The goal shown when none was asked for. It stays, although a coin can make another one the newest.
  const [firstId, setFirstId] = useState('');
  const [drops, setDrops] = useState(0);
  // Broken open on this visit: the halves part, and the goal keeps its place among the open ones.
  const [brokenHere, setBrokenHere] = useState('');
  // Counts the choices made further down, which bring the page back to its top.
  const [topAsks, setTopAsks] = useState(0);
  useEffect(() => clearSavingsError, []);
  useEffect(() => { if (topAsks) scroll.current?.scrollTo({ y: 0, animated: true }); }, [topAsks]);

  let goal = data?.goals.find(row => row.id === goalId) ?? data?.goals.find(row => row.id === firstId);
  if (data && !goal) {
    goal = firstGoal(data.goals, data.contributions) ?? undefined;
    if (goal) setFirstId(goal.id);
  }
  const lists = useMemo(() => data && attempt(() => savingsLists(data.goals, data.contributions, today)), [data, today]);
  const shown = useMemo(() => {
    if (!data || !goal) return null;
    return attempt(() => {
      const summary = savingsSummary(goal, data.contributions);
      return { ...summary, ...alkansya(goal, summary.savedCentavos) };
    });
  }, [data, goal]);
  const summary = shown?.value ?? null;
  const calculationError = shown?.error || lists?.error || '';
  const ready = !loading && !error;
  const canManage = !!goal && !!summary && ready;
  const { ipon = null, card = null, finished = [], saved } = lists?.value ?? {};
  const tiles = data && lists?.value ? data.goals.filter(row => lists.value!.open.includes(row) || row.id === brokenHere && row.kind !== 'ipon') : [];
  const isIpon = goal?.kind === 'ipon', noTarget = goal?.plan === 'any', broken = !!goal?.brokenOn;
  // One goal needs no choice, unless a finished goal or the ipon is on screen instead of it.
  const showTiles = tiles.length > 1 || (tiles.length === 1 && !tiles.some(row => row.id === goal?.id));
  const errorFor = (id?: string) => taps.error && taps.error.goalId === id ? taps.error.text : '';

  function select(id: string) {
    clearSavingsError();
    setBrokenHere('');
    router.setParams({ goalId: id });
    setTopAsks(count => count + 1);
  }
  function breakGoal(id: string) {
    setBrokenHere(id);
    void breakOpen(id).then(done => {
      // The ipon is a card until now. Its broken alkansya shows at the top.
      if (done && id !== goal?.id) { router.setParams({ goalId: id }); setTopAsks(count => count + 1); }
    });
  }
  // Same confirmation popup as the other deletes. The goal and its records are copied when it
  // opens, so the delete matches what the popup described.
  function confirmDelete(target: SavingsGoal, records: SavingsContribution[]) {
    clearError();
    setApproved({ goal: { ...target }, records: records.map(record => ({ ...record })) });
  }
  async function deleteGoal() {
    if (!approved) return;
    if (await run(async () => { showSaved(savingsResource, await deleteSavingsGoalWithState(approved.goal, approved.records)); })) setApproved(null);
  }
  const deleteCount = approved?.records.length ?? 0;
  const attached = deleteCount === 0 ? '' : deleteCount === 1 ? ' and its 1 savings record' : ` and all ${deleteCount} savings records`;

  const small = contentWidth < 310, scale = small ? 0.8 : 1;
  const side = contentWidth - ALKANSYA.width * scale - 24;
  const oneColumn = fontScale > 1.3;
  const cardLook = { backgroundColor: C.surface, boxShadow: `0px 0px 0px 1px ${C.ring}, 0px 1px 2px ${C.shadow}, 0px 8px 16px -4px ${C.shadow}` };
  // The coins sit a little lower without goals above them, and a button stands where the coins were.
  const coins = summary?.state === 'filling', foot = showTiles ? coins ? 48 : 84 : coins ? 24 : 48;
  const newGoal = () => router.push('/savings-goal');
  const editButton = !!goal && <Pressable accessibilityRole="button" accessibilityLabel="Edit Savings Goal" accessibilityState={{ disabled: busy }} disabled={busy}
    onPress={withInteractionSound(() => router.push({ pathname: '/savings-goal', params: { goalId: goal.id } }))}
    style={({ pressed }) => ({ minWidth: 48, minHeight: 48, marginVertical: -12, paddingLeft: 12, flexDirection: 'row', alignItems: 'center', gap: 6, opacity: pressed || busy ? 0.65 : 1 })}>
    <BulsaSymbol name={Icons.edit} size={20} tintColor={C.accent} accessible={false} />
    <Text style={{ color: C.accent, fontSize: 16, lineHeight: 24, fontWeight: '600' }}>Edit</Text>
  </Pressable>;
  const beside = { flex: 1, minHeight: ALKANSYA.height * scale, justifyContent: 'space-between', gap: 16 } as const;

  // While the ipon is chosen, its card takes the place of the alkansya.
  const iponCard = () => <View style={{ gap: 16, marginTop: 8 }}>
    <IponCard card={card} title={ipon?.title ?? '52-week ipon'} width={contentWidth} error={errorFor(ipon?.id ?? 'ipon')} targetCentavos={ipon?.targetCentavos}
      onStart={(plan, step) => void startIponCard(plan, step).then(done => { if (done && !goal) setTopAsks(count => count + 1); })} onPunch={(week, amount) => { if (ipon) void punchWeek(ipon.id, week, amount); }}
      onSave={amount => { if (ipon) void dropCoin(ipon, amount); }} onOther={() => { if (ipon) router.push({ pathname: '/record-savings', params: { goalId: ipon.id } }); }}
      onBreak={() => { if (ipon) breakGoal(ipon.id); }} />
  </View>;

  return <BulsaScreen scrollRef={scroll} header={<View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
    <BackButton disabled={busy} />
    {canManage && <HeaderDeleteButton accessibilityLabel="Delete Savings Goal" accessibilityHint="Opens a confirmation" disabled={busy}
      onPress={() => confirmDelete(goal!, summary!.history)} />}
  </View>}>
    <View style={{ flexDirection: 'row', flexWrap: oneColumn ? 'wrap' : 'nowrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <Text accessibilityRole="header" style={[ui.title, { flexShrink: 1 }]}>{canManage && !showTiles ? goal!.title : 'Savings goals'}</Text>
      {canManage && !showTiles && editButton}
    </View>
    {!!deleteError && !approved && <Text accessibilityLiveRegion="polite" style={ui.error}>{deleteError}</Text>}
    {!ready ? <ReadState loading={loading} error={error} retry={() => void reload()} /> : <>
      {showTiles && <View accessibilityRole="radiogroup" accessibilityLabel="Savings goals" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {tiles.map(row => {
          const selected = row.id === goal?.id, have = saved?.get(row.id) ?? 0;
          const full = row.brokenOn ? 'Finished' : `${percentLabel(Math.min(have, row.targetCentavos), row.targetCentavos)} full`;
          return <Pressable key={row.id} accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={`${row.title}, ${full}`}
            onPress={withInteractionSound(() => select(row.id))}
            style={({ pressed }) => [cardLook, { width: oneColumn ? '100%' : (contentWidth - 12) / 2, minHeight: 72, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: small ? 8 : 12, transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
            <SelectionFade visible={selected} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 16, borderWidth: 2, borderColor: C.accent }} />
            <MiniAlkansya level={Math.min(1, have / row.targetCentavos)} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={small || fontScale > 1 ? 2 : 1} style={{ fontSize: 14, lineHeight: 20, fontWeight: '600', color: C.text }}>{row.title}</Text>
              <Text style={{ fontSize: 14, lineHeight: 20, color: C.muted, fontVariant: ['tabular-nums', 'lining-nums'] }}>{full}</Text>
            </View>
          </Pressable>;
        })}
        <Pressable accessibilityRole="button" accessibilityLabel="Create a goal" onPress={withInteractionSound(newGoal)}
          style={({ pressed }) => ({ width: oneColumn ? '100%' : (contentWidth - 12) / 2, minHeight: 72, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed', borderColor: C.outline, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
          <BulsaSymbol name={Icons.plus} size={20} tintColor={C.accent} accessible={false} />
          <Text style={{ color: C.accent, fontSize: 16, lineHeight: 24, fontWeight: '600' }}>New goal</Text>
        </Pressable>
      </View>}

      {!!calculationError && <Text style={ui.error}>{calculationError}</Text>}
      {/* A running ipon is used every week, so it comes before the invitation to start a goal. */}
      {!goal && !!ipon && !calculationError && iponCard()}
      {!goal && !calculationError && <View style={{ flexDirection: 'row', gap: 24 }}>
        <Alkansya level={0} dark={dark} scale={scale} accessibilityLabel="An empty bamboo coin bank" />
        <View style={[beside, { paddingTop: 12, paddingBottom: 16 }]}>
          <View style={{ gap: 8 }}>
            <Text accessibilityRole="header" style={ui.heading}>Start an alkansya</Text>
            <Text style={[ui.body, { color: C.muted }]}>Name one thing you want to save for. Drop in coins as you save, then break it open when it is full.</Text>
          </View>
          <BulsaButton title="Set Savings Goal" onPress={newGoal} />
        </View>
      </View>}

      {!!goal && !!summary && <>
        {showTiles && <View style={{ marginTop: 8, flexDirection: 'row', flexWrap: oneColumn ? 'wrap' : 'nowrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Text accessibilityRole="header" style={[ui.heading, { flexShrink: 1 }]}>{goal.title}</Text>
          {editButton}
        </View>}
        {isIpon && !broken ? iponCard() : <>
          <View style={{ flexDirection: 'row', gap: 24 }}>
            <Alkansya level={summary.level} broken={broken} playBreak={brokenHere === goal.id} drops={drops} dark={dark} scale={scale}
              accessibilityLabel={`${goal.title}, bamboo coin bank${broken ? ', broken open' : ''}`} valueText={`${shortPesos(summary.savedCentavos)} saved${noTarget ? '' : ` of ${shortPesos(goal.targetCentavos)}`}`} />
            <View style={[beside, { paddingTop: 8, paddingBottom: fontScale > 1.3 ? 8 : foot * scale }]}>
              <View>
                <AlkansyaAmount goalId={goal.id} savedCentavos={summary.savedCentavos} drops={drops} width={side} />
                <Text style={[ui.body, { color: C.muted }]}>{noTarget ? 'saved in 52 weeks' : `saved of ${shortPesos(goal.targetCentavos)}`}</Text>
                <Text accessibilityLiveRegion="polite" style={[ui.body, { marginTop: 16, fontWeight: '600' }]}>
                  {broken && brokenHere === goal.id ? showTiles ? 'It is in Finished now.' : 'You did it. Record where it goes.' : summary.state === 'ready' ? 'Goal reached' : summary.nextMarkText}
                </Text>
                {!noTarget && summary.savedCentavos > goal.targetCentavos && <Text style={ui.caption}>{shortPesos(summary.savedCentavos - goal.targetCentavos)} above target</Text>}
                {!broken && summary.state !== 'ready' && <SavingsDeadline deadline={goal.deadline} remaining={summary.remainingCentavos} />}
              </View>
              {broken ? !isIpon && <BulsaButton title="Start a New One" onPress={newGoal} />
                : summary.state === 'ready' ? <BulsaButton title="Break It Open" onPress={() => breakGoal(goal.id)} />
                  : <View style={{ gap: 12 }}>
                    <AlkansyaCoins coins={summary.coins} left={summary.remainingCentavos} width={Math.min(188, side)}
                      onDrop={amount => void dropCoin(goal, amount, () => setDrops(count => count + 1))} />
                    <Text style={{ fontSize: 14, lineHeight: 20, color: C.muted }}>Tap a coin to drop it in</Text>
                  </View>}
            </View>
          </View>
          {!broken && !!errorFor(goal.id) && <Text accessibilityLiveRegion="polite" style={ui.error}>{errorFor(goal.id)}</Text>}
          {!broken && <View style={{ flexDirection: oneColumn ? 'column' : 'row', gap: 12 }}>
              <View style={{ flex: oneColumn ? undefined : 1 }}><BulsaButton secondary title="Record Savings" onPress={() => router.push({ pathname: '/record-savings', params: { goalId: goal.id } })} /></View>
              {!showTiles && <View style={{ flex: oneColumn ? undefined : 1 }}><BulsaButton secondary title="New Goal" accessibilityLabel="Create a goal" onPress={newGoal} /></View>}
          </View>}
          <Text style={ui.caption}>Savings don’t move wallet money.</Text>
        </>}
      </>}

      {!calculationError && !(isIpon && !broken) && (!!goal || !ipon) && iponCard()}
      {finished.length > 0 && <View style={{ gap: 16, marginTop: 8 }}>
        <Text accessibilityRole="header" style={ui.heading}>Finished</Text>
        <View style={[cardLook, { borderRadius: 20, paddingHorizontal: 16 }]}>
          {finished.map(({ goal: row, savedCentavos }, at) => {
            const text = `${shortPesos(savedCentavos)} saved, opened ${row.brokenOn === today ? 'today' : shortDate(row.brokenOn!, today)}`;
            return <Pressable key={row.id} accessibilityRole="button" accessibilityLabel={`${row.title}, ${text}`} accessibilityState={{ selected: row.id === goal?.id }}
              onPress={withInteractionSound(() => select(row.id))} style={({ pressed }) => ({ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.75 : 1 })}>
              <BrokenAlkansya background={C.summary} />
              <View style={{ flex: 1, minWidth: 0, minHeight: 64, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: at ? 1 : 0, borderColor: C.track }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[ui.body, { fontWeight: '600' }]}>{row.title}</Text>
                  <Text style={{ fontSize: 14, lineHeight: 20, color: C.muted }}>{text}</Text>
                </View>
                <BulsaSymbol name={Icons.chevron} size={20} tintColor={C.muted} accessible={false} />
              </View>
            </Pressable>;
          })}
        </View>
      </View>}
      {!!goal && !!summary && <SavingsHistory key={goal.id} title={showTiles || ipon || finished.length ? goal.title : ''} records={summary.history} startedOn={goal.startedOn} today={today} disabled={busy || taps.busy}
          onEdit={broken ? undefined : record => setCorrection({ record, mode: 'edit' })} onDelete={broken ? undefined : record => setCorrection({ record, mode: 'delete' })} />}
      {!!goal && broken && <View style={{ gap: 12 }}>
        <Text style={ui.caption}>Open it again to change its records.</Text>
        <BulsaButton secondary title="Open It Again" onPress={() => void openAgain(goal.id)} />
        {!!errorFor(goal.id) && <Text accessibilityLiveRegion="polite" style={ui.error}>{errorFor(goal.id)}</Text>}
      </View>}
      {!!ipon && ipon.id !== goal?.id && !!card?.punchedCount && <SoftButton title={`See ${ipon.title} Records`} onPress={() => select(ipon.id)} />}
    </>}
    {!!approved && <ConfirmPopup title="Delete savings goal?"
      message={`This permanently deletes ${approved.goal.title}${attached}. Your wallet balances, income, expenses and Total Budget stay the same.`}
      confirmLabel={busy ? 'Deleting…' : 'Delete Goal'} keepLabel="Keep Goal" busy={busy} error={deleteError}
      onConfirm={() => void deleteGoal()} onKeep={() => setApproved(null)} />}
    {!!correction && <SavingsCorrectionPopup record={correction.record} mode={correction.mode} dateLocked={!!goal?.startedOn} onClose={() => setCorrection(null)} onSaved={() => setCorrection(null)} />}
  </BulsaScreen>;
}
