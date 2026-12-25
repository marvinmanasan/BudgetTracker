import { pocketLook, type PocketLook } from '../constants/fabrics';
import { useBulsaTheme } from './use-bulsa-theme';

/** The pocket's fabric in the current look. A chosen Banig stays, whatever the patches say. */
export function usePocketLook(): PocketLook {
  const { dark, preferences } = useBulsaTheme();
  const style = preferences.themeStyle;
  return pocketLook(preferences.pocketFabrics?.[style] ?? 'theme', style, dark);
}
