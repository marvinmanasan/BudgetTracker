import { Pressable, Text, View } from 'react-native';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useTransactionUndo } from '../hooks/use-transaction-undo';
import { feedback, interactionSound } from '../services/feedback';
import { formatCentavos } from '../lib/money';
import { BulsaSymbol } from './bulsa-symbol';
import { Icons } from './bulsa-ui';

// Dark snackbar: a message with Undo and a close ×. The screen decides where it sits.
export function UndoBar({ message, error, busy, onUndo, onDismiss }: { message: string; error?: string; busy: boolean; onUndo?: () => void; onDismiss: () => void }) {
  const { colors: C, dark } = useBulsaTheme();
  return <View accessibilityRole="alert" style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 16, paddingRight: 4, paddingVertical: 6, borderRadius: 16, backgroundColor: C.summary }}>
    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
      <Text accessibilityLiveRegion="polite" style={{ fontSize: 16, lineHeight: 24, fontWeight: '500', color: C.onSummary }}>{message}</Text>
      {!!error && <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, lineHeight: 21, color: C.summaryMuted }}>{error}</Text>}
    </View>
    {onUndo && <Pressable accessibilityRole="button" accessibilityLabel={busy ? 'Restoring…' : 'Undo'} accessibilityState={{ disabled: busy }} disabled={busy} hitSlop={2}
      onPress={() => { interactionSound('undo'); onUndo(); }}
      style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 12, borderRadius: 12, justifyContent: 'center', opacity: pressed || busy ? 0.7 : 1 })}>
      <Text style={{ fontSize: 16, fontWeight: '600', color: dark ? C.accent : C.selected }}>{busy ? 'Restoring…' : 'Undo'}</Text>
    </Pressable>}
    <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" accessibilityState={{ disabled: busy }} disabled={busy} hitSlop={2} onPress={() => { interactionSound('close'); onDismiss(); }}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', opacity: pressed || busy ? 0.7 : 1 })}>
      <BulsaSymbol name={Icons.close} size={18} tintColor={C.summaryMuted} accessible={false} />
    </Pressable>
  </View>;
}

// "{Category} deleted · ₱X" for the last deleted record.
export function UndoNotice({ onRestored }: { onRestored: () => void }) {
  const undo = useTransactionUndo();
  if (!undo.record && !undo.error) return null;
  const message = undo.record ? `${undo.record.category} deleted · ${formatCentavos(undo.record.amountCentavos)}` : 'Delete failed';
  return <UndoBar message={message} error={undo.error} busy={undo.busy} onDismiss={undo.dismiss}
    onUndo={undo.record ? () => { void undo.undo().then(restored => { if (restored) { feedback('success'); onRestored(); } }); } : undefined} />;
}
