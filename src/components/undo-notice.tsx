import { Pressable, Text, View } from 'react-native';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useTransactionUndo } from '../hooks/use-transaction-undo';
import { feedback, interactionSound } from '../services/feedback';
import { formatCentavos } from '../lib/money';
import { BulsaSymbol } from './bulsa-symbol';
import { Icons } from './bulsa-ui';

// Dark snackbar: "{Category} deleted · ₱X" with Undo and a close ×. The screen decides where it sits.
export function UndoNotice({ onRestored }: { onRestored: () => void }) {
  const { colors: C, dark } = useBulsaTheme();
  const undo = useTransactionUndo();
  if (!undo.record && !undo.error) return null;
  const message = undo.record ? `${undo.record.category} deleted · ${formatCentavos(undo.record.amountCentavos)}` : 'Delete failed';
  return <View accessibilityRole="alert" style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 16, paddingRight: 4, paddingVertical: 6, borderRadius: 16, backgroundColor: C.summary }}>
    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
      <Text accessibilityLiveRegion="polite" style={{ fontSize: 16, lineHeight: 24, fontWeight: '500', color: C.onSummary }}>{message}</Text>
      {!!undo.error && <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, lineHeight: 21, color: C.summaryMuted }}>{undo.error}</Text>}
    </View>
    {undo.record && <Pressable accessibilityRole="button" accessibilityLabel={undo.busy ? 'Restoring…' : 'Undo'} accessibilityState={{ disabled: undo.busy }} disabled={undo.busy}
      onPress={() => { interactionSound('undo'); void undo.undo().then(restored => { if (restored) { feedback('success'); onRestored(); } }); }}
      style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 12, borderRadius: 12, justifyContent: 'center', opacity: pressed || undo.busy ? 0.7 : 1 })}>
      <Text style={{ fontSize: 16, fontWeight: '600', color: dark ? C.accent : C.selected }}>{undo.busy ? 'Restoring…' : 'Undo'}</Text>
    </Pressable>}
    <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" accessibilityState={{ disabled: undo.busy }} disabled={undo.busy} onPress={() => { interactionSound('close'); undo.dismiss(); }}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', opacity: pressed || undo.busy ? 0.7 : 1 })}>
      <BulsaSymbol name={Icons.close} size={18} tintColor={C.summaryMuted} accessible={false} />
    </Pressable>
  </View>;
}
