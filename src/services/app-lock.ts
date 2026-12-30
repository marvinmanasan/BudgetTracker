import { requireOptionalNativeModule } from 'expo';
import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';

// App Lock uses the phone's own check (fingerprint, face, PIN or pattern). Bulsa keeps no
// password, so there is nothing to forget and nothing to steal.
export async function canLock(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try { return await LocalAuthentication.getEnrolledLevelAsync() !== LocalAuthentication.SecurityLevel.NONE; }
  catch { return false; }
}

export async function authenticate(promptMessage: string): Promise<boolean> {
  try { return (await LocalAuthentication.authenticateAsync({ promptMessage })).success; }
  catch { return false; }
}

/** The check when opening Bulsa or turning App Lock off. A phone whose screen lock was removed
 *  has nothing left to check, so it passes: otherwise the owner could never reach their records
 *  or turn App Lock off again. */
export async function unlock(promptMessage = 'Unlock Bulsa'): Promise<boolean> {
  try {
    if (await LocalAuthentication.getEnrolledLevelAsync() === LocalAuthentication.SecurityLevel.NONE) return true;
  } catch { return false; }
  return authenticate(promptMessage);
}

// Expo Go cannot load local native modules, so there the preview stays visible.
const privacy = Platform.OS === 'android'
  ? requireOptionalNativeModule<{ setHidden(value: boolean): Promise<void>; setDarkButtons(value: boolean): Promise<void> }>('BulsaPrivacy')
  : null;

// Android draws a popup as its own window, so one that opens while the lock is up would sit on
// top of it. Work that ends in a popup after a trip out of Bulsa waits here first.
let covered = false;
let waiting: (() => void)[] = [];
export function setRecordsCovered(value: boolean) {
  covered = value;
  if (covered) return;
  const ready = waiting;
  waiting = [];
  ready.forEach(resume => resume());
}
/** Resolves when App Lock is not covering the records. */
export function whenRecordsShown(): Promise<void> {
  return covered ? new Promise(resolve => { waiting.push(resolve); }) : Promise.resolve();
}

/** Colors Android's Back, Home and Recents buttons for the look on screen. */
export async function darkenPhoneButtons(dark: boolean): Promise<void> {
  try { await privacy?.setDarkButtons(dark); } catch { /* The buttons still work. */ }
}

/** Blanks the recent-apps preview. Android's flag for this also blocks screenshots. */
export async function hideFromRecents(hidden: boolean): Promise<void> {
  try { await privacy?.setHidden(hidden); } catch { /* The lock itself still works. */ }
}
