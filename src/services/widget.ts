import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

// Expo Go cannot load local native modules, so there is no widget there.
const widget = Platform.OS === 'android'
  ? requireOptionalNativeModule<{ setChips(json: string): Promise<void>; setMessage(json: string): Promise<void>; takeAsked(): Promise<string | null> }>('BulsaWidget')
  : null;

/** open: a tap opens Bulsa instead of saving, because of App Lock or a question about the chip. */
export type WidgetChip = { id: string; name: string; price: string; open: boolean };
export type WidgetColors = { page: string; face: string; text: string; muted: string; accent: string };

/** What the widget on the home screen shows. The widget is an extra: Bulsa works without it. */
export async function showWidgetChips(chips: WidgetChip[], colors: WidgetColors): Promise<void> {
  try { await widget?.setChips(JSON.stringify({ chips, colors })); } catch { /* See above. */ }
}
/** The line under the chips. undo: the record that Undo takes back, as text. */
export async function showWidgetMessage(text: string, undo = ''): Promise<void> {
  try { await widget?.setMessage(JSON.stringify({ text, undo })); } catch { /* See above. */ }
}
/** The id of the chip whose tap opened Bulsa, once. */
export async function takeWidgetChip(): Promise<string | null> {
  try { return await widget?.takeAsked() ?? null; } catch { return null; }
}
