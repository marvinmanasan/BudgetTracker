import { requireOptionalNativeModule } from 'expo';
import { PermissionsAndroid, Platform } from 'react-native';
import type { BillNotice } from '../lib/bill-notices';

// Expo Go cannot load local native modules, so there the switch is not shown.
const notices = Platform.OS === 'android'
  ? requireOptionalNativeModule<{ setNotices(json: string): Promise<void>; areAllowed(): Promise<boolean> }>('BulsaNotices')
  : null;
export const canRemind = !!notices;

export async function setBillNotices(list: BillNotice[]): Promise<void> {
  try { await notices?.setNotices(JSON.stringify(list)); } catch { /* The reminders inside Bulsa still work. */ }
}

/** Asks Android once. False when notifications are off for Bulsa. */
export async function allowNotices(): Promise<boolean> {
  if (!notices) return false;
  if (Number(Platform.Version) >= 33) await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS');
  return notices.areAllowed();
}
