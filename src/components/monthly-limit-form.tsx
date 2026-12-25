import { withInteractionSound } from '../services/feedback';
import { useCanGoBack, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler, Switch, Text, View } from 'react-native';
import { BulsaScreen } from './bulsa-screen';
import { BackButton, useUI } from './bulsa-form';
import { BulsaButton } from './bulsa-button';
import { HeaderDeleteButton } from './header-delete-button';
import { ConfirmPopup } from './confirm-popup';
import { showSavedMessage } from './saved-toast';
import { AmountCard, Icons, InfoHint } from './bulsa-ui';
import { SoftButton } from './monthly-limit-notice';
import { useLedger, useSaveAction } from '../hooks/use-ledger';
import { deleteMonthlyLimit, setMonthlyLimit } from '../storage/budgets';
import { centavosInput } from '../lib/editing';
import { parseBalance } from '../lib/form-money';
import { monthlyTotals } from '../lib/ledger';
import { monthName } from '../lib/display-date';
import { formatCentavos } from '../lib/money';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useSafeRouter } from '../hooks/use-safe-router';
import { useDiscardGuard } from '../hooks/use-discard-guard';

export function MonthlyLimitForm({ month, initial, sourceError, sourceLoading, retry }: { month: string; initial: number | null; sourceError: string; sourceLoading: boolean; retry: () => void }) {
  const router = useSafeRouter();
  const canGoBack = useCanGoBack();
  const ui = useUI();
  const { preferences, saving: preferenceSaving, save: savePreference, colors } = useBulsaTheme();
  const [deleteReview, setDeleteReview] = useState<number | null>(null);
  const [amount, setAmount] = useState(initial === null ? '' : centavosInput(initial));
  // "Show on expense form" is part of the form: it is saved with the limit, on Save.
  const [showOnExpense, setShowOnExpense] = useState(preferences.showMonthlyLimitOnExpense);
  // False while another screen is in front ("Use a Different Timeline" carries this draft there).
  const [onScreen, setOnScreen] = useState(true);
  // The limit this draft started from. Focus refreshes may update `initial`, but the
  // save must compare against what the user saw, so a changed limit is not overwritten.
  const [loadedLimit] = useState(initial);
  const { data, error: readError, reload } = useLedger();
  const { busy, error, run, clearError } = useSaveAction();
  const spent = data ? monthlyTotals(data, month).expenseCentavos : null;
  const dirty = amount !== (loadedLimit === null ? '' : centavosInput(loadedLimit)) || showOnExpense !== preferences.showMonthlyLimitOnExpense;
  // Leaving with changes asks "Discard changes?" first. Only while this screen is in front: saving a
  // limit on the screen above also closes this one, and that must not be stopped by a hidden question.
  const { discardPopup, allowLeave } = useDiscardGuard(dirty && onScreen, { busy });
  useFocusEffect(useCallback(() => { setOnScreen(true); return () => setOnScreen(false); }, []));
  useFocusEffect(useCallback(() => { const sub = BackHandler.addEventListener('hardwareBackPress', () => {
    if (busy) return true;
    if (deleteReview === null) return false;
    setDeleteReview(null);
    return true;
  }); return () => sub.remove(); }, [busy, deleteReview]));
  const draftLimit = parseBalance(amount);
  async function save() {
    const saved = await run(async () => {
      const value = parseBalance(amount);
      if (value === null || value < 0) throw new Error('Enter a limit of zero or more, with up to two decimal places.');
      // The switch saves first: if it fails, nothing is saved and Save can simply be tried again.
      if (showOnExpense !== preferences.showMonthlyLimitOnExpense && !await savePreference({ showMonthlyLimitOnExpense: showOnExpense })) {
        throw new Error('Could not save "Show on expense form". Nothing was saved. Please try again.');
      }
      await setMonthlyLimit(month, value, loadedLimit);
    });
    if (saved) close('Monthly limit saved.');
  }
  function close(message: string) {
    allowLeave();
    showSavedMessage(message);
    if (canGoBack) router.back();
    else router.replace('/budgets');
  }
  const blocked = busy || sourceLoading || !!sourceError;
  // Delete asks in the one confirmation popup; it deletes the limit shown when it opened.
  async function deleteLimit(expected: number) {
    if (blocked) return;
    if (await run(() => deleteMonthlyLimit(month, expected))) { setDeleteReview(null); close('Monthly limit deleted.'); }
  }
  // Order: which month, the amount, what it leaves, then the display switch and the other timeline.
  return <BulsaScreen header={<View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
    <BackButton disabled={busy || deleteReview !== null} />
    {initial !== null && <HeaderDeleteButton accessibilityLabel="Delete spending limit" accessibilityHint="Opens a confirmation"
      disabled={blocked} onPress={() => { clearError(); setDeleteReview(initial); }} />}
  </View>}
    footer={<BulsaButton title={busy ? 'Saving…' : 'Save Limit'} disabled={busy || sourceLoading || !!sourceError} onPress={() => void save()} />}>
    <View style={{ gap: 4 }}>
      <Text style={ui.caption}>{monthName(month)}</Text>
      <Text accessibilityRole="header" style={ui.title}>Monthly limit</Text>
    </View>
    {!!sourceError && <><Text style={ui.error}>{sourceError}</Text><BulsaButton secondary disabled={busy} title="Try Again" onPress={retry} /></>}
    {sourceLoading && <Text style={ui.caption}>Refreshing monthly limit…</Text>}
    <AmountCard label="Limit" value={amount} onChangeText={value => { setAmount(value); clearError(); }} editable={!busy}
      footer={readError ? null : spent !== null ? <Text style={ui.caption}>{formatCentavos(spent)} spent{draftLimit !== null && draftLimit >= 0 ? ` · ${formatCentavos(draftLimit - spent)} left` : ''}</Text> : null} />
    {!!readError && <><Text style={ui.error}>{readError}</Text><BulsaButton secondary disabled={busy} title="Refresh Spending" onPress={() => void reload()} /></>}
    <View style={[ui.card, { gap: 4, paddingHorizontal: 16, paddingVertical: 12 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Text style={[ui.body, { flex: 1, fontWeight: '500' }]}>Show on expense form</Text>
        <Switch
          value={showOnExpense}
          accessibilityRole="switch"
          accessibilityLabel="Show on expense form"
          accessibilityHint="Saved with the limit"
          accessibilityState={{ checked: showOnExpense, disabled: preferenceSaving || busy }}
          disabled={preferenceSaving || busy}
          trackColor={{ false: colors.track, true: colors.accent }}
          thumbColor={showOnExpense ? colors.switchThumb : colors.muted}
          ios_backgroundColor={colors.track}
          onValueChange={withInteractionSound(setShowOnExpense, 'toggle')}
        />
      </View>
      <Text style={ui.caption}>Shows the limit for its date.</Text>
    </View>
    <InfoHint text="Doesn't move wallet money" />
    {!!error && deleteReview === null && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
    <View style={{ alignItems: 'flex-start' }}>
      <SoftButton icon={Icons.repeat} title="Use a Different Timeline" disabled={blocked} onPress={() => router.push({ pathname: '/spending-limit', params: { amount } })} />
    </View>
    {deleteReview !== null && <ConfirmPopup title="Delete monthly limit?"
      message={`${monthName(month)} · ${formatCentavos(deleteReview)}. This also removes any category limits for this month.`}
      confirmLabel={busy ? 'Deleting…' : 'Delete Limit'} keepLabel="Keep Limit" busy={busy} error={error || sourceError}
      onConfirm={() => void deleteLimit(deleteReview)} onKeep={() => setDeleteReview(null)} />}
    {discardPopup}
  </BulsaScreen>;
}
