import { memo, useState } from 'react';
import { Text, View } from 'react-native';
import { CARD_PADDING } from '../constants/shape';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useSafeRouter } from '../hooks/use-safe-router';
import { backupReminderDue, snoozeDate } from '../lib/backup-reminder';
import { displayDate } from '../lib/display-date';
import { BulsaButton } from './bulsa-button';
import { useUI } from './bulsa-form';
import { cardLook } from './overview-parts';

// Records live only on the phone, so Overview suggests a backup about once a month.
export const BackupReminder = memo(function BackupReminder({ records, today }: { records: number; today: string }) {
  const ui = useUI();
  const router = useSafeRouter();
  const { colors: C, preferences, saving, save } = useBulsaTheme();
  const [failed, setFailed] = useState(false);
  const { lastBackupDate, backupReminderAfter } = preferences;
  if (!backupReminderDue({ records, today, lastBackupDate, backupReminderAfter })) return null;
  async function remindLater() {
    setFailed(false);
    if (!(await save({ backupReminderAfter: snoozeDate(today) }))) setFailed(true);
  }
  return <View style={[cardLook(C), { padding: CARD_PADDING, gap: 12 }]}>
    <Text accessibilityRole="header" style={ui.heading}>Back Up Your Records</Text>
    <Text style={ui.body}>Your records are only on this phone. {lastBackupDate ? `Last backup: ${displayDate(lastBackupDate)}.` : 'You have no backup yet.'}</Text>
    <BulsaButton title="Back Up Now" onPress={() => router.push('/backup')} />
    <BulsaButton secondary title="Remind Me in a Week" disabled={saving} onPress={() => void remindLater()} />
    {failed && <Text accessibilityLiveRegion="polite" style={ui.error}>Could not save this. Try again.</Text>}
  </View>;
});
