// When Overview should suggest a backup. Dates are local YYYY-MM-DD.
export const REMINDER_MIN_RECORDS = 10;
export const REMINDER_DAYS = 30;
export const SNOOZE_DAYS = 7;

const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;

export function snoozeDate(today: string): string {
  return new Date((dayNumber(today) + SNOOZE_DAYS) * 86_400_000).toISOString().slice(0, 10);
}

export function backupReminderDue({ records, today, lastBackupDate, backupReminderAfter }: {
  records: number; today: string; lastBackupDate?: string; backupReminderAfter?: string;
}): boolean {
  if (records < REMINDER_MIN_RECORDS) return false;
  // A date further away than one snooze means the phone's clock moved back: ignore it.
  if (backupReminderAfter && today < backupReminderAfter && backupReminderAfter <= snoozeDate(today)) return false;
  if (!lastBackupDate) return true;
  const age = dayNumber(today) - dayNumber(lastBackupDate);
  return age < 0 || age >= REMINDER_DAYS;
}
