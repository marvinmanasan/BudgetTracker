import { withInteractionSound } from '../services/feedback';
import { CenteredPopup } from '../components/centered-popup';
import { useCanGoBack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useMemo, useState, useCallback } from 'react';
import { BackHandler, Pressable, Text, View } from 'react-native';
import { BulsaScreen } from '../components/bulsa-screen';
import { ReadState, useUI } from '../components/bulsa-form';
import { ScreenTop } from '../components/screen-top';
import { BulsaButton } from '../components/bulsa-button';
import { BulsaSymbol } from '../components/bulsa-symbol';
import { IconTile, Icons, type SymbolName } from '../components/bulsa-ui';
import { ActivityHeroAmount } from '../components/activity-amount';
import { ADJUSTMENT_ICON } from '../components/activity-filters';
import { UndoNotice } from '../components/undo-notice';
import { MoneyReview } from '../components/money-review';
import { SHAPE } from '../constants/shape';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { useSafeRouter } from '../hooks/use-safe-router';
import { useCategoryIcons } from '../hooks/use-category-icons';
import { useTransactionUndo } from '../hooks/use-transaction-undo';
import { balanceEffectsSignature, deletionPreview } from '../lib/editing';
import type { Transaction } from '../types/transaction';
import { useLedger, useSaveAction } from '../hooks/use-ledger';
import { activityRecord, type ActivityRow } from '../lib/activity';
import { displayDate } from '../lib/display-date';

// Delete with a trash icon (never the primary action). framed: in the review, where it is one of the two buttons.
function DeleteButton({ title, disabled, framed = false, onPress }: { title: string; disabled: boolean; framed?: boolean; onPress: () => void }) {
  const { colors: C } = useBulsaLook();
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled }} disabled={disabled} onPress={withInteractionSound(onPress)}
    style={({ pressed }) => ({ minHeight: framed ? 54 : 48, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: SHAPE.button, ...(framed && { borderWidth: 1.5, borderColor: C.warning, backgroundColor: C.button }), opacity: disabled ? 0.45 : pressed ? 0.75 : 1 })}>
    <BulsaSymbol name={Icons.trash} size={20} tintColor={C.warning} accessible={false} />
    <Text style={{ fontSize: 16, fontWeight: '600', color: C.warning, flexShrink: 1 }}>{title}</Text>
  </Pressable>;
}

export default function ActivityRecord() {
  const router = useSafeRouter();
  const canGoBack = useCanGoBack();
  const ui = useUI();
  const { colors: C } = useBulsaLook();
  const { symbolFor } = useCategoryIcons(), { fontScale } = useResponsive();
  const { record } = useLocalSearchParams<{ record?: string | string[] }>();
  const ledger = useLedger();
  // Held while deleting: the deletion shows everywhere at once, and this screen keeps its record until it closes.
  const [held, setHeld] = useState<typeof ledger | null>(null);
  const { data, loading, error, reload } = held ?? ledger;
  const item = useMemo(() => {
    if (!data || typeof record !== 'string') return undefined;
    return activityRecord(data, record);
  }, [data, record]);
  const transaction = typeof record === 'string' ? data?.transactions.find(t => 'transaction-' + t.id === record) : undefined;
  const undo = useTransactionUndo();
  const { run } = useSaveAction();
  // Delete opens from this screen's own Delete button (Activity's select mode uses its own popup).
  const [deleting, setDeleting] = useState<Transaction | null>(null);
  const preview = useMemo(() => {
    if (!data || !deleting) return null;
    try { return deletionPreview(data, deleting.id); }
    catch { return null; }
  }, [data, deleting]);
  useFocusEffect(useCallback(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (undo.busy) return true;
      if (deleting) { setDeleting(null); return true; }
      return false;
    });
    return () => listener.remove();
  }, [deleting, undo.busy]));
  async function confirmDelete() {
    if (!deleting || !preview) return;
    setHeld(ledger);
    if (await run(() => undo.remove(deleting, balanceEffectsSignature(preview)))) {
      // Back to the list it came from; with nothing to go back to, show the existing Activity tab.
      if (canGoBack) router.back(); else router.goToTab('/activity');
    } else setHeld(null);
  }

  const icon = (row: ActivityRow): SymbolName => row.type === 'expense' || row.type === 'income' ? symbolFor(row.title) : row.type === 'transfer' ? Icons.transfer : row.type === 'opening' ? Icons.wallet : ADJUSTMENT_ICON;
  const details = (row: ActivityRow) => [
    { label: 'Date', value: displayDate(row.date) },
    ...row.fields.map(field => field.label === 'Saved At' ? { label: 'Time', value: field.value.replace(/^Saved at /, '') } : field),
  ];
  const footer = !loading && !error && item && transaction ? <>
    {/* Side by side while both words fit. */}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      <View style={{ flexGrow: 1, flexBasis: 140 * Math.max(1, fontScale) }}><BulsaButton secondary title="Edit" icon={Icons.edit} onPress={() => router.push({ pathname: '/edit-entry', params: { id: transaction.id } })} /></View>
      <View style={{ flexGrow: 1, flexBasis: 140 * Math.max(1, fontScale) }}><BulsaButton secondary title="Duplicate" icon={Icons.copy} onPress={() => router.push({ pathname: '/entry', params: { type: transaction.type, copy: transaction.id } })} /></View>
    </View>
    <View>
      <DeleteButton title="Delete" disabled={undo.busy || !!undo.record} onPress={() => setDeleting({ ...transaction })} />
      <Text style={[ui.caption, { textAlign: 'center' }]}>{undo.record ? 'Undo or dismiss the last delete first' : 'You can undo a delete'}</Text>
    </View>
  </> : undefined;

  return <BulsaScreen header={<ScreenTop title={item?.title ?? 'Record'} />} footer={footer}>
    <UndoNotice onRestored={() => void reload(true)} />
    {loading || error ? <ReadState loading={loading} error={error} retry={() => void reload()} /> : !item ?
      <View style={ui.card}><Text style={ui.heading}>Record not found</Text></View> :
      <>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <IconTile icon={icon(item)} size={56} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <ActivityHeroAmount item={item} room={Math.ceil(56 * Math.min(1.5, fontScale)) + 14} />
            {/* An expense or income has all of this in its title and rows. */}
            {item.type !== 'expense' && item.type !== 'income' && <Text style={{ fontSize: 16, lineHeight: 24, color: C.muted }}>{item.detail}</Text>}
          </View>
        </View>
        <View style={[ui.card, { paddingVertical: 6, gap: 0 }]}>
          {details(item).map((field, index) => <View key={field.label} accessible accessibilityLabel={`${field.label}, ${field.value}`}
            style={{ minHeight: 48, paddingVertical: 9, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', justifyContent: 'space-between', columnGap: 16, rowGap: 2, borderTopWidth: index ? 1 : 0, borderColor: C.track }}>
            <Text style={{ fontSize: 15, lineHeight: 20, color: C.muted }}>{field.label}</Text>
            <Text style={{ flexShrink: 1, marginLeft: 'auto', fontSize: 15, lineHeight: 20, fontWeight: '600', color: C.text, textAlign: 'right' }}>{field.value}</Text>
          </View>)}
        </View>
      </>
    }
    {deleting && <CenteredPopup plain onClose={() => setDeleting(null)} busy={undo.busy} footer={<>
      <DeleteButton framed title={undo.busy ? 'Deleting…' : 'Delete Record'} disabled={undo.busy || !preview || !!undo.record} onPress={() => void confirmDelete()} />
      <BulsaButton secondary title="Keep Record" disabled={undo.busy} onPress={() => setDeleting(null)} />
    </>}>
      <Text accessibilityRole="header" style={ui.title}>Delete {deleting.type === 'expense' ? 'expense' : 'income'}?</Text>
      <Text style={ui.body}>{deleting.category} · {displayDate(deleting.date)}</Text>
      {preview ? <MoneyReview {...preview} walletIds={[deleting.walletId]} /> : <Text style={ui.error}>Couldn’t preview this. Go back and try again.</Text>}
      <Text style={ui.caption}>You can undo this in Activity.</Text>
      {!!undo.error && <><Text style={ui.error}>{undo.error}</Text><BulsaButton secondary title="Refresh Balances" disabled={undo.busy} onPress={() => { setDeleting(null); void reload(); }} /></>}
    </CenteredPopup>}
  </BulsaScreen>;
}
