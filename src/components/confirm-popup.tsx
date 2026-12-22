import { Text, View } from 'react-native';
import { useUI } from './bulsa-form';
import { BulsaButton } from './bulsa-button';
import { IconTile, Icons, type SymbolName } from './bulsa-ui';
import { CenteredPopup } from './centered-popup';

// The one confirmation style for the whole app (replaces phone alerts): white popup,
// icon, title, one short line, then the action and the way back in the footer.
// Labels follow one pattern: "Delete X" / "Keep X", "Discard Changes" / "Keep Editing".
export function ConfirmPopup({ title, message, confirmLabel, keepLabel, onConfirm, onKeep, destructive = true, busy = false, error, icon }: {
  title: string; message?: string; confirmLabel: string; keepLabel: string;
  onConfirm: () => void; onKeep: () => void; destructive?: boolean; busy?: boolean; error?: string; icon?: SymbolName;
}) {
  const ui = useUI();
  return <CenteredPopup plain busy={busy} onClose={onKeep} footer={<>
    <BulsaButton destructive={destructive} title={confirmLabel} disabled={busy} onPress={onConfirm} />
    <BulsaButton secondary sound="close" title={keepLabel} disabled={busy} onPress={onKeep} />
  </>}>
    <View style={{ alignItems: 'center', gap: 12 }}>
      <IconTile icon={icon ?? (destructive ? Icons.trash : Icons.edit)} size={48} tone={destructive ? 'warning' : undefined} />
      <Text accessibilityRole="header" style={[ui.heading, { textAlign: 'center' }]}>{title}</Text>
      {!!message && <Text style={[ui.body, { textAlign: 'center' }]}>{message}</Text>}
      {!!error && <Text accessibilityLiveRegion="polite" style={[ui.error, { textAlign: 'center' }]}>{error}</Text>}
    </View>
  </CenteredPopup>;
}
