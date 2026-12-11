import { useCanGoBack, useRouter, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler, Switch, Text, View } from 'react-native';
import { BulsaScreen } from './bulsa-screen';
import { BackButton, useUI } from './bulsa-form';
import { BulsaButton } from './bulsa-button';
import { HeaderDeleteButton } from './header-delete-button';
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

export function MonthlyLimitForm({ month, initial, sourceError, sourceLoading, retry }: { month: string; initial: number | null; sourceError: string; sourceLoading: boolean; retry: () => void }) {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const ui = useUI();
  const { preferences, saving: preferenceSaving, save: savePreference, colors } = useBulsaTheme();
  const [deleteReview, setDeleteReview] = useState<number | null>(null);
  const [settingError, setSettingError] = useState('');
  const [amount, setAmount] = useState(initial === null ? '' : centavosInput(initial));
  // The limit this draft started from. Focus refreshes may update `initial`, but the
  // save must compare against what the user saw, so a changed limit is not overwritten.
  const [loadedLimit] = useState(initial);
  const { data, error: readError, reload } = useLedger();
  const { busy, error, run } = useSaveAction();
  const spent = data ? monthlyTotals(data, month).expenseCentavos : null;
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
      await setMonthlyLimit(month, value, loadedLimit);
    });
    if (saved) close();
  }
  function close() {
    if (canGoBack) router.back();
    else router.replace('/budgets');
  }
  const blocked = busy || sourceLoading || !!sourceError;
  if (deleteReview !== null) return <BulsaScreen header={<BackButton disabled={busy} onPress={() => setDeleteReview(null)} />}
    footer={<>
      <BulsaButton destructive title={busy ? 'Deleting…' : 'Delete limit'} disabled={blocked} onPress={async () => {
        if (await run(() => deleteMonthlyLimit(month, deleteReview))) close();
      }} />
      <BulsaButton secondary title="Keep limit" disabled={busy} onPress={() => setDeleteReview(null)} />
    </>}>
    <Text accessibilityRole="header" style={ui.title}>Delete spending limit?</Text>
    <View style={[ui.card, { gap: 4 }]}>
      <Text style={ui.caption}>{monthName(month)}</Text>
      <Text style={[ui.heading, { fontVariant: ['tabular-nums'] }]}>{formatCentavos(deleteReview)}</Text>
    </View>
    <Text style={ui.body}>This also removes any category limits for this month.</Text>
    {(error || sourceError) && <Text accessibilityLiveRegion="polite" style={ui.error}>{error || sourceError}</Text>}
  </BulsaScreen>;
  // Order: which month, the amount, what it leaves, then the display switch and the other timeline.
  return <BulsaScreen header={<View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
    <BackButton disabled={busy} />
    {initial !== null && <HeaderDeleteButton accessibilityLabel="Delete spending limit" accessibilityHint="Opens a confirmation"
      disabled={blocked} onPress={() => setDeleteReview(initial)} />}
  </View>}
    footer={<BulsaButton title={busy ? 'Saving…' : 'Save Limit'} disabled={busy || sourceLoading || !!sourceError} onPress={() => void save()} />}>
    <View style={{ gap: 4 }}>
      <Text style={ui.caption}>{monthName(month)}</Text>
      <Text accessibilityRole="header" style={ui.title}>Monthly limit</Text>
    </View>
    {!!sourceError && <><Text style={ui.error}>{sourceError}</Text><BulsaButton secondary disabled={busy} title="Try Again" onPress={retry} /></>}
    {sourceLoading && <Text style={ui.caption}>Refreshing monthly limit…</Text>}
    <AmountCard label="Limit" value={amount} onChangeText={setAmount} editable={!busy}
      footer={readError ? null : spent !== null ? <Text style={[ui.caption, { fontVariant: ['tabular-nums'] }]}>{formatCentavos(spent)} spent{draftLimit !== null && draftLimit >= 0 ? ` · ${formatCentavos(draftLimit - spent)} left` : ''}</Text> : null} />
    {!!readError && <><Text style={ui.error}>{readError}</Text><BulsaButton secondary disabled={busy} title="Refresh Spending" onPress={() => void reload()} /></>}
    <View style={[ui.card, { gap: 4, paddingVertical: 12 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Text style={[ui.body, { flex: 1, fontWeight: '500' }]}>Show on expense form</Text>
        <Switch
          value={preferences.showMonthlyLimitOnExpense}
          accessibilityRole="switch"
          accessibilityLabel="Show on expense form"
          accessibilityState={{ checked: preferences.showMonthlyLimitOnExpense, disabled: preferenceSaving || busy }}
          disabled={preferenceSaving || busy}
          trackColor={{ false: colors.track, true: colors.accent }}
          thumbColor={preferences.showMonthlyLimitOnExpense ? colors.switchThumb : colors.muted}
          ios_backgroundColor={colors.track}
          onValueChange={async value => {
            const saved = await savePreference({ showMonthlyLimitOnExpense: value });
            setSettingError(saved ? '' : 'Could not save this choice. Your previous choice is still saved. Please try again.');
          }}
        />
      </View>
      <Text style={ui.caption}>Shows the limit for its date.</Text>
    </View>
    {!!settingError && <Text accessibilityLiveRegion="polite" style={ui.error}>{settingError}</Text>}
    <InfoHint text="Doesn't move wallet money" />
    {!!error && <Text style={ui.error}>{error}</Text>}
    <View style={{ alignItems: 'flex-start' }}>
      <SoftButton icon={Icons.repeat} title="Use a Different Timeline" disabled={blocked} onPress={() => router.push({ pathname: '/spending-limit', params: { amount } })} />
    </View>
  </BulsaScreen>;
}
