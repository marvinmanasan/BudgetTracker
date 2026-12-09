import { useCanGoBack, useRouter, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler, Switch, Text, View } from 'react-native';
import { BulsaScreen } from './bulsa-screen';
import { BackButton, Field, useUI } from './bulsa-form';
import { BulsaButton } from './bulsa-button';
import { HeaderDeleteButton } from './header-delete-button';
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
      await setMonthlyLimit(month, value);
    });
    if (saved) close();
  }
  function close() {
    if (canGoBack) router.back();
    else router.replace('/budgets');
  }
  const blocked = busy || sourceLoading || !!sourceError;
  if (deleteReview !== null) return <BulsaScreen header={<BackButton disabled={busy} onPress={() => setDeleteReview(null)} />}>
    <Text style={ui.title}>Delete spending limit?</Text>
    <Text style={ui.heading}>{monthName(month)}</Text>
    <Text style={ui.body}>{formatCentavos(deleteReview)}</Text>
    <Text style={ui.body}>This also removes any category limits for this month. Your expenses and wallet balances stay the same.</Text>
    {(error || sourceError) && <Text accessibilityLiveRegion="polite" style={ui.error}>{error || sourceError}</Text>}
    <BulsaButton title="Keep limit" disabled={busy} onPress={() => setDeleteReview(null)} />
    <BulsaButton destructive title={busy ? 'Deleting…' : 'Delete limit'} disabled={blocked} onPress={async () => {
      if (await run(() => deleteMonthlyLimit(month, deleteReview))) close();
    }} />
  </BulsaScreen>;
  // Order: which month, the amount, what it leaves, then the optional display switch and other actions.
  return <BulsaScreen header={<View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
    <BackButton disabled={busy} />
    {initial !== null && <HeaderDeleteButton accessibilityLabel="Delete spending limit" accessibilityHint="Opens a confirmation"
      disabled={blocked} onPress={() => setDeleteReview(initial)} />}
  </View>}>
    <View style={{ gap: 4 }}>
      <Text style={ui.caption}>{monthName(month)}</Text>
      <Text style={ui.title}>Monthly Limit</Text>
    </View>
    {!!sourceError && <><Text style={ui.error}>{sourceError}</Text><BulsaButton secondary disabled={busy} title="Try Again" onPress={retry} /></>}
    {sourceLoading && <Text style={ui.caption}>Refreshing monthly limit…</Text>}
    <Field label="Spending Limit (PHP)" value={amount} onChangeText={setAmount} placeholder="0.00" keyboardType="decimal-pad" editable={!busy} />
    {readError ? <><Text style={ui.error}>{readError}</Text><BulsaButton secondary disabled={busy} title="Refresh Spending" onPress={() => void reload()} /></>
      : spent !== null && <Text style={ui.body}>Spent so far: {formatCentavos(spent)}{draftLimit !== null && draftLimit >= 0 ? ` · Remaining: ${formatCentavos(draftLimit - spent)}` : ''}</Text>}
    <Text style={ui.caption}>Zero is a valid spending limit. This does not change any wallet balance or Total Budget. Choose a different month from Budgets.</Text>
    <View style={ui.card}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Text style={[ui.body, { flex: 1 }]}>Show on expense form</Text>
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
      <Text style={ui.caption}>See how an expense affects the limit for its date.</Text>
    </View>
    {!!settingError && <Text accessibilityLiveRegion="polite" style={ui.error}>{settingError}</Text>}
    {!!error && <Text style={ui.error}>{error}</Text>}
    <BulsaButton title={busy ? 'Saving…' : 'Save Monthly Limit'} disabled={busy || sourceLoading || !!sourceError} onPress={() => void save()} />
    <BulsaButton secondary title="Use a Different Timeline" disabled={blocked} onPress={() => router.push({ pathname: '/spending-limit', params: { amount } })} />
    <BulsaButton secondary title="Cancel" disabled={busy} onPress={close} />
  </BulsaScreen>;
}
