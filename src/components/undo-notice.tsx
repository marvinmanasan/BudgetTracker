import { Pressable, Text, View } from 'react-native';
import { MESSAGE_SHADOW, messageColors } from '../constants/raised';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useTransactionUndo } from '../hooks/use-transaction-undo';
import { feedback, interactionSound } from '../services/feedback';
import { formatCentavos } from '../lib/money';
import { BulsaSymbol } from './bulsa-symbol';
import { Icons } from './bulsa-ui';
import { MessageMotion } from './motion-views';

// Floating message with Undo and a close ×. The screen decides where it sits.
export function UndoBar({ message, error, busy, onUndo, onDismiss }: { message: string; error?: string; busy: boolean; onUndo?: () => void; onDismiss: () => void }) {
  const { colors: C, dark } = useBulsaTheme();
  const colors = messageColors(C, dark);
  return <MessageMotion accessibilityRole="alert" style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 16, paddingRight: 4, paddingVertical: 2, borderRadius: 16, backgroundColor: colors.face, boxShadow: MESSAGE_SHADOW }}>
    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
      <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, lineHeight: 20, fontWeight: '500', color: colors.ink }}>{message}</Text>
      {!!error && <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, lineHeight: 20, color: colors.muted }}>{error}</Text>}
    </View>
    {onUndo && <Pressable accessibilityRole="button" accessibilityLabel={busy ? 'Restoring…' : 'Undo'} accessibilityState={{ disabled: busy }} disabled={busy} hitSlop={2}
      onPress={() => { interactionSound('undo'); onUndo(); }}
      style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 12, borderRadius: 12, justifyContent: 'center', opacity: pressed || busy ? 0.7 : 1 })}>
      <Text style={{ fontSize: 14, lineHeight: 20, fontWeight: '700', textDecorationLine: 'underline', color: colors.ink }}>{busy ? 'Restoring…' : 'Undo'}</Text>
    </Pressable>}
    <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" accessibilityState={{ disabled: busy }} disabled={busy} hitSlop={2} onPress={() => { interactionSound('close'); onDismiss(); }}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', opacity: pressed || busy ? 0.7 : 1 })}>
      <BulsaSymbol name={Icons.close} size={18} tintColor={colors.muted} accessible={false} />
    </Pressable>
  </MessageMotion>;
}

// "{Category} deleted · ₱X" for the last deleted record.
export function UndoNotice({ onRestored }: { onRestored: () => void }) {
  const undo = useTransactionUndo();
  if (!undo.record && !undo.error) return null;
  const message = undo.record ? `${undo.record.category} deleted · ${formatCentavos(undo.record.amountCentavos)}` : 'Delete failed';
  return <UndoBar message={message} error={undo.error} busy={undo.busy} onDismiss={undo.dismiss}
    onUndo={undo.record ? () => { void undo.undo().then(restored => { if (restored) { feedback('success'); onRestored(); } }); } : undefined} />;
}
