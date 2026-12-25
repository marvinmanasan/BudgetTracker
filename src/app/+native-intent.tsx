import { router } from 'expo-router';
import { shortcutType } from '../lib/shortcut-link';

// Holding the app icon and picking Add Expense or Add Income while Bulsa is already open. By itself the
// router would reuse a form that is on screen and leave it as it was, so the new form opens on top instead.
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  const type = initial ? null : shortcutType(path);
  if (!type) return path;
  try { router.push({ pathname: '/entry', params: { type } }); return ''; }
  catch { return path; } // Still behind the first unlock: the router keeps the link until then.
}
