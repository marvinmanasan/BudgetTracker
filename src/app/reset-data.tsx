import { withInteractionSound } from '../services/feedback';
import { CenteredPopup } from '../components/centered-popup';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler, Pressable, Switch, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { BulsaScreen } from '../components/bulsa-screen';
import { BulsaButton } from '../components/bulsa-button';
import { BulsaSymbol } from '../components/bulsa-symbol';
import { BackButton, ReadState, useUI } from '../components/bulsa-form';
import { Chip, ChipGrid, IconTile, Icons, walletIdIcon, type SymbolName } from '../components/bulsa-ui';
import { MoneyReview } from '../components/money-review';
import { UndoNotice } from '../components/undo-notice';
import { showSavedMessage } from '../components/saved-toast';
import { useLedger, useSaveAction } from '../hooks/use-ledger';
import { useSafeRouter } from '../hooks/use-safe-router';
import { useTransactionUndo } from '../hooks/use-transaction-undo';
import { refreshAllSharedData } from '../hooks/shared-store';
import { noSpendResource, patchesResource } from '../hooks/daily-store';
import { previewReset, resetsEverything, type ResetSelection, type ResetPreview } from '../lib/selective-reset';
import { applyReset } from '../storage/selective-reset';


const emptyKinds = () => ({ expenses: false, income: false, transfers: false, adjustments: false });
const kindLabels = { expenses: 'Expenses', income: 'Income', transfers: 'Transfers', adjustments: 'Balance Adjustments', startingBalances: 'Starting Balances', noSpendDays: 'No-Spend Days', patches: 'Patches' } as Record<string, string>;
const kindIcons = { expenses: Icons.expense, income: Icons.income, transfers: Icons.transfer, adjustments: Icons.scale, startingBalances: Icons.wallet, noSpendDays: Icons.calendar, patches: { ios: 'rosette', android: 'workspace_premium', web: 'workspace_premium' } } as Record<string, SymbolName>;
// The daily records are listed only when this reset removes them.
const reviewCounts = (preview: ResetPreview) => Object.entries({ ...preview.counts, ...preview.dailyCounts });
const stepEntrance = FadeIn.duration(180).reduceMotion(ReduceMotion.System);

/**
 * Choice-chip look (CHIP SPEC v2) for a pick-several group: record types can be combined, so each chip
 * is a checkbox, not a radio. Same size selected or not (1px less padding under the 2px border).
 */
function CheckChip({ label, icon, selected, disabled, onPress, accessibilityLabel }: { label: string; icon: SymbolName; selected: boolean; disabled: boolean; onPress: () => void; accessibilityLabel: string }) {
  const { colors: C } = useBulsaTheme();
  return <Pressable accessibilityRole="checkbox" accessibilityLabel={accessibilityLabel} accessibilityState={{ checked: selected, disabled }} disabled={disabled} hitSlop={2} onPress={withInteractionSound(onPress)}
    style={({ pressed }) => ({
      minHeight: 48, paddingHorizontal: selected ? 13 : 14, paddingVertical: 6, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
      backgroundColor: selected ? C.selected : C.surface, borderWidth: selected ? 2 : 1, borderColor: selected ? C.accent : C.track, opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
    })}>
    <BulsaSymbol name={selected ? Icons.check : icon} size={selected ? 16 : 18} tintColor={C.accent} accessible={false} />
    <Text numberOfLines={2} style={{ flexShrink: 1, fontSize: 16, lineHeight: 22, fontWeight: selected ? '600' : '500', color: C.text, textAlign: 'center' }}>{label}</Text>
  </Pressable>;
}

export default function ResetSelectedData() {
  const router = useSafeRouter();
  const ui = useUI();
  const { colors: C } = useBulsaTheme();
  const { data, balances, loading, error: readError, reload } = useLedger();
  const { busy, error, run } = useSaveAction();
  const undo = useTransactionUndo();
  const [scope, setScope] = useState<ResetSelection['scope'] | null>(null);
  const [walletId, setWalletId] = useState('');
  const [kinds, setKinds] = useState(emptyKinds);
  const [resetStartingBalances, setStarting] = useState(false);
  const [review, setReview] = useState<{ selection: ResetSelection; preview: ResetPreview; label: string } | null>(null);
  const [validation, setValidation] = useState('');
  const blocked = busy || undo.busy;
  const allKinds = kinds.expenses && kinds.income && kinds.transfers && kinds.adjustments;
  // Keep Records (and Back) closes the confirmation without deleting anything.
  function keepRecords() { setReview(null); }
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (blocked) return true;
      if (review) { setReview(null); return true; } return false;
    }); return () => sub.remove();
  }, [blocked, review]));
  function refreshDaily() { void noSpendResource.refresh(); void patchesResource.refresh(); }
  function chooseScope(next: ResetSelection['scope']) {
    setScope(previous => previous === next ? null : next); setWalletId(''); setKinds(emptyKinds()); setStarting(false); setValidation('');
  }
  function prepare() {
    try {
      if (!scope || !data) throw new Error('Choose a wallet or All Wallets.');
      const pending = undo.snapshot();
      if (pending.busy || pending.record) throw new Error('Undo or dismiss the pending deletion before resetting data.');
      const selection: ResetSelection = { scope, ...(scope === 'wallet' ? { walletId } : {}), kinds: { ...kinds }, resetStartingBalances };
      const noSpendDays = noSpendResource.get().data, patches = patchesResource.get().data;
      // A full reset removes these too. Without them the review would not say so.
      if (resetsEverything(selection) && !(noSpendDays && patches)) {
        refreshDaily();
        throw new Error('Reading your no-spend days and patches. Tap Preview Selection again.');
      }
      const preview = previewReset(data, selection, { noSpendDays: noSpendDays ?? [], patches: patches ?? [] });
      const label = scope === 'wallet' ? data.wallets.find(w => w.id === walletId)!.name : 'All Wallets';
      setReview({ selection, preview, label }); setValidation('');
    } catch (cause) { setValidation(cause instanceof Error ? cause.message : 'Check your selection.'); }
  }
  // Only this explicit tap deletes. The pending-Undo check repeats inside the save, in case one appeared.
  async function commit() {
    if (!review || !review.preview.hasChanges) return;
    const saved = await run(async () => {
      const pending = undo.snapshot();
      if (pending.busy || pending.record) throw new Error('Resolve the pending Undo before resetting data.');
      await applyReset(review.selection, review.preview.signature);
      // Many records changed: refresh every screen's shared copy.
      await refreshAllSharedData();
    });
    // Return to Settings (where Reset was opened) and show the result there.
    // Opened directly from a link (no screen behind it): go to Overview instead.
    if (saved) {
      showSavedMessage('Selected records removed. Other records and wallet names were kept.');
      if (router.canGoBack()) router.back(); else router.replace('/');
    }
  }
  return <BulsaScreen header={<BackButton disabled={blocked} />}
    footer={data && !readError ? <>
      {/* Beside the button: at the end of the page it was below the fold, so a tap seemed to do nothing. */}
      {!!validation && <Text accessibilityLiveRegion="polite" style={ui.error}>{validation}</Text>}
      <BulsaButton title="Preview Selection" disabled={blocked || !!undo.record} onPress={prepare} />
    </> : undefined}>
    <Animated.View entering={stepEntrance} style={{ gap: 16 }}>
    <Text accessibilityRole="header" style={ui.title}>Reset Selected Data</Text>
    <UndoNotice onRestored={() => void reload(true)} />
    {undo.record && <Text style={ui.caption}>Restore or dismiss the pending transaction Undo first.</Text>}
    {(!data && loading) || readError ? <ReadState loading={loading} error={readError} retry={() => void reload()} /> : !data ? null : <>
    {review && <CenteredPopup plain onClose={keepRecords} busy={blocked} footer={<>
      {review.preview.hasChanges && <BulsaButton destructive title={busy ? 'Deleting…' : 'Delete Selected Records'} disabled={blocked || !!undo.record} onPress={() => void commit()} />}
      <BulsaButton secondary title="Keep Records" disabled={blocked} onPress={keepRecords} />
    </>}>
      <View style={{ alignItems: 'center', gap: 8 }}>
        <IconTile icon={Icons.trash} size={56} tone="warning" />
        <Text accessibilityRole="header" style={[ui.heading, { textAlign: 'center' }]}>Confirm Selected Reset</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32, maxWidth: '100%', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 16, backgroundColor: C.soft }}>
          <BulsaSymbol name={review.selection.scope === 'wallet' ? walletIdIcon(review.selection.walletId) : Icons.wallet} size={16} tintColor={C.accent} accessible={false} />
          <Text style={{ flexShrink: 1, fontSize: 16, lineHeight: 24, fontWeight: '600', color: C.text }}>{review.label}</Text>
        </View>
      </View>
      <View style={{ borderRadius: 16, borderWidth: 1, borderColor: C.track, paddingHorizontal: 16 }}>
        {reviewCounts(review.preview).map(([key, count], index, all) => <View key={key} accessible accessibilityLabel={`${kindLabels[key]}: ${count}`}
          style={{ minHeight: 48, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: index === all.length - 1 ? 0 : 1, borderColor: C.track }}>
          <BulsaSymbol name={kindIcons[key] ?? Icons.list} size={18} tintColor={count ? C.warning : C.muted} accessible={false} />
          <Text style={{ flex: 1, minWidth: 0, fontSize: 16, lineHeight: 24, fontWeight: count ? '600' : '400', color: count ? C.text : C.muted }}>{kindLabels[key]}</Text>
          <Text style={{ fontSize: 16, lineHeight: 24, fontWeight: count ? '700' : '400', color: count ? C.text : C.muted }}>{count}</Text>
        </View>)}
      </View>
      {!review.preview.hasChanges ? <Text style={ui.body}>No matching records. Nothing has been changed.</Text> : <>
        <MoneyReview before={review.preview.before} after={review.preview.after} walletIds={review.preview.affectedWalletIds} negativeExplanation="Remaining records exceed remaining funding. Negative balances can result from removing funding; only the selected records will be removed." />
        {review.preview.counts.transfers > 0 && <Text style={ui.body}>A transfer is one record. Removing it reverses both wallet effects, including a wallet outside your selection.</Text>}
        <Text style={ui.caption}>Wallet names, inclusion, hidden status, custom choices, monthly limits, savings, quick adds, payday{review.preview.dailyCounts ? '' : ', no-spend days, patches'} and settings stay saved. Unselected records stay unchanged.</Text>
        {review.preview.dailyCounts && <Text style={ui.body}>This is a full reset, so your no-spend days and patches are removed too.</Text>}
        {review.selection.resetStartingBalances && <Text style={ui.body}>Selected wallets will need starting balances again. No income is created.</Text>}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
          <BulsaSymbol name={Icons.info} size={18} tintColor={C.warning} accessible={false} style={{ marginTop: 2 }} />
          <Text style={{ flex: 1, minWidth: 0, fontSize: 16, lineHeight: 24, fontWeight: '500', color: C.warning }}>This permanently removes the reviewed records. Single-record Undo cannot recover a bulk reset.</Text>
        </View>
      </>}
      {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
    </CenteredPopup>}
    <View style={[ui.card, { gap: 12, padding: 16 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <BulsaSymbol name={Icons.info} size={18} tintColor={C.accent} accessible={false} style={{ marginTop: 2 }} />
        <Text style={[ui.caption, { flex: 1, minWidth: 0 }]}>For a wrong balance, use Adjust Balance and keep your correct transactions. Choose records below only when you want to remove them.</Text>
      </View>
      <BulsaButton secondary title="Manage Wallet Balances" disabled={blocked} onPress={() => router.goToTab('/wallets')} />
    </View>
    <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={ui.heading}>Choose Where</Text>
      <ChipGrid max={2} minItemWidth={140}>
        {(['wallet', 'all'] as const).map(value => <Chip key={value} icon={value === 'wallet' ? Icons.wallet : Icons.list} selected={scope === value}
          label={value === 'wallet' ? 'One Wallet' : 'All Wallets'} disabled={blocked} onPress={() => chooseScope(value)} />)}
      </ChipGrid>
      {scope === 'wallet' && !!balances?.wallets.length && <ChipGrid max={2} minItemWidth={140}>
        {balances.wallets.map(w => <Chip key={w.id} icon={walletIdIcon(w.id)} selected={walletId === w.id}
          label={w.name + (w.hidden ? ' · Hidden' : '') + (!w.included ? ' · Excluded' : '')} disabled={blocked}
          onPress={() => { setWalletId(previous => previous === w.id ? '' : w.id); setKinds(emptyKinds()); setStarting(false); setValidation(''); }} />)}
      </ChipGrid>}
      {scope === 'all' && <Text style={ui.body}>Includes every hidden or excluded wallet.</Text>}
    </View>
    {scope && <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={ui.heading}>Choose What to Remove</Text>
      <ChipGrid max={2} minItemWidth={140}>
        {(['expenses', 'income', 'transfers', 'adjustments'] as const).map(kind => <CheckChip key={kind} label={kindLabels[kind]} icon={kindIcons[kind]} selected={kinds[kind]}
          accessibilityLabel={`Remove ${kind}`} disabled={blocked} onPress={() => { setKinds(previous => ({ ...previous, [kind]: !previous[kind] })); setStarting(false); setValidation(''); }} />)}
      </ChipGrid>
      <View style={[ui.card, { gap: 12, padding: 16 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <IconTile icon={Icons.wallet} />
          <Text style={[ui.body, { flex: 1, minWidth: 0, fontWeight: '600' }]}>Starting Balances</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
          <Text style={[ui.body, { flex: 1, minWidth: 0, color: C.muted }]}>Reset Starting Balances</Text>
          <Switch hitSlop={12} accessibilityLabel="Reset Starting Balances" disabled={blocked || !allKinds} value={resetStartingBalances} onValueChange={withInteractionSound(setStarting, 'toggle')} trackColor={{ false: C.track, true: C.accent }} thumbColor={C.switchThumb} />
        </View>
        <Text style={ui.caption}>Available only when all linked financial history is selected. Otherwise starting balances stay saved.{scope === 'all' ? ' For All Wallets this is a full reset: it also removes your no-spend days and patches.' : ''}</Text>
      </View>
    </View>}
    <View style={[ui.card, { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 16 }]}>
      <BulsaSymbol name={Icons.info} size={18} tintColor={C.accent} accessible={false} style={{ marginTop: 2 }} />
      <Text style={[ui.body, { flex: 1, minWidth: 0, fontSize: 16, lineHeight: 24 }]}>After choosing where and what to remove, tap Preview Selection to review the affected records and balances. Nothing is deleted until you confirm.</Text>
    </View>
    </>}
    {!!error && !review && <><Text style={ui.error} accessibilityLiveRegion="polite">{error}</Text><BulsaButton secondary title="Refresh and Review Again" disabled={blocked} onPress={() => { setReview(null); void reload(); refreshDaily(); }} /></>}
    </Animated.View>
  </BulsaScreen>;
}
