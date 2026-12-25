import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

// Expo Go cannot load local native modules, so there the app icon has no menu.
const shortcuts = Platform.OS === 'android'
  ? requireOptionalNativeModule<{ install(): Promise<void> }>('BulsaShortcuts')
  : null;

/** Puts Add Expense and Add Income in the menu of the app icon. An update can move their icons, so each start sets them again. */
export async function installAppShortcuts(): Promise<void> {
  try { await shortcuts?.install(); } catch { /* The menu is an extra: Bulsa works without it. */ }
}
