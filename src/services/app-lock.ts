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

/** The check when opening Bulsa. A phone whose screen lock was removed has nothing left to
 *  check, so it opens: otherwise the owner could never reach their records again. */
export async function unlock(): Promise<boolean> {
  try {
    if (await LocalAuthentication.getEnrolledLevelAsync() === LocalAuthentication.SecurityLevel.NONE) return true;
  } catch { return false; }
  return authenticate('Unlock Bulsa');
}
