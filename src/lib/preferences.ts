import { POCKET_FABRICS, type PocketFabric } from '../types/daily';
import type { Ledger } from '../types/wallet';
import { APP_SIZES, type AppSize } from './fit';
import { MAX_SUGGESTIONS_SEEN } from './quick-suggestion';
import { validateDate } from './validation';

export const SOUND_PROFILES = ['minimal', 'balanced', 'immersive'] as const;
export type SoundProfile = typeof SOUND_PROFILES[number];
// What the cues sound like: Refined (soft ticks, default) or Classic (the original tones).
export const SOUND_STYLES = ['refined', 'classic'] as const;
export type SoundStyle = typeof SOUND_STYLES[number];

// The three looks: Leather (default), Denim and Capiz. The first two keep the names they were saved with.
export const THEME_STYLES = ['stitched', 'denim', 'capiz'] as const;
export type ThemeStyle = typeof THEME_STYLES[number];

// Where Total Budget sits. The first one is what everybody had before there was a choice.
export const TOTAL_STYLES = ['pocket', 'card'] as const;
export type TotalStyle = typeof TOTAL_STYLES[number];

export type LimitWarnings = { at80: boolean; at90: boolean; categories: boolean };
/** Enough for many limits and categories. Older ones belong to periods that are over. */
export const MAX_SHOWN_WARNINGS = 60;

export type AppearanceChoice = 'light' | 'dark' | 'system';
// last*WalletId: the wallet last used for that kind of entry, offered first next time (fewer taps).
export type Preferences = {
  displayName: string; themeStyle: ThemeStyle; appearance: AppearanceChoice; onboardingComplete: boolean; showMonthlyLimitOnExpense: boolean; walletOrder?: string[];
  // Interaction feedback, on by default. Older saved settings without these get the defaults.
  sounds: boolean; haptics: boolean; soundProfile: SoundProfile; soundStyle: SoundStyle;
  // Ask for the phone's fingerprint, face or PIN before showing records.
  appLock: boolean;
  // Local dates (YYYY-MM-DD) for the backup reminder on Overview.
  lastBackupDate?: string; backupReminderAfter?: string;
  lastExpenseWalletId?: string; lastIncomeWalletId?: string; lastTransferFromId?: string; lastTransferToId?: string;
  // Amounts on Overview and Wallets are hidden. Kept after a restart.
  hideAmounts?: boolean;
  // The two parts of Overview that can be turned off. Without a value they show.
  overviewBills?: boolean; overviewThread?: boolean;
  // Early warnings of the spending limits, off until they are turned on, and the ones already shown.
  limitWarnings?: LimitWarnings; limitWarningsShown?: string[];
  // Each look remembers its own pocket fabric.
  pocketFabrics?: Partial<Record<ThemeStyle, PocketFabric>>;
  // Total Budget in a pocket or on a card. Without a value it is the pocket.
  totalStyle?: TotalStyle;
  // How large everything is drawn. Without a value Bulsa follows the width of the phone.
  appSize?: AppSize;
  // Bill reminders as notifications of the phone. Without a value they are off.
  billNotices?: boolean;
  // Quick adds that were offered and not wanted.
  quickSuggestionsSeen?: string[];
  // The newest month wrap that was opened (YYYY-MM), and whether the 3.0.0 card was closed.
  lastWrapOpened?: string; whatsNewSeen?: boolean;
  // Whether the card about the three themes was closed. It is apart from whatsNewSeen, so it shows once to people who closed that one.
  newLookSeen?: boolean;
};
export const REMEMBERED_WALLET_KEYS = ['lastExpenseWalletId', 'lastIncomeWalletId', 'lastTransferFromId', 'lastTransferToId'] as const;
export const BACKUP_DATE_KEYS = ['lastBackupDate', 'backupReminderAfter'] as const;
export const OPTIONAL_KEYS: readonly string[] = ['walletOrder', ...REMEMBERED_WALLET_KEYS, ...BACKUP_DATE_KEYS, 'hideAmounts', 'overviewBills', 'overviewThread', 'limitWarnings', 'limitWarningsShown', 'pocketFabrics', 'totalStyle', 'appSize', 'quickSuggestionsSeen', 'billNotices', 'lastWrapOpened', 'whatsNewSeen', 'newLookSeen'];
export const DEFAULT_PREFERENCES: Preferences = { displayName: '', themeStyle: 'stitched', appearance: 'light', onboardingComplete: false, showMonthlyLimitOnExpense: false, sounds: true, haptics: true, soundProfile: 'balanced', soundStyle: 'refined', appLock: false };

export const isDate = (value: unknown): value is string => {
  try { validateDate(value as string); return true; } catch { return false; }
};

export function resolveAppearance(choice: AppearanceChoice, system: string | null | undefined): 'light' | 'dark' {
  return choice === 'system' ? (system === 'dark' ? 'dark' : 'light') : choice;
}

export function needsIntroduction(complete: boolean, data: Ledger): boolean {
  return !complete && data.transactions.length === 0 && data.changes.length === 0 && data.transfers.length === 0;
}

/** Saved settings with every unreadable one replaced, so a single bad value never stops Bulsa from opening. */
export function repairPreferences(saved: Preferences): Preferences {
  const repaired = { ...saved };
  const readable = (key: keyof Preferences) => {
    try { validatePreferences({ ...DEFAULT_PREFERENCES, [key]: saved[key] }); return true; } catch { return false; }
  };
  for (const key of OPTIONAL_KEYS as (keyof Preferences)[]) if (saved[key] !== undefined && !readable(key)) delete repaired[key];
  for (const key of Object.keys(DEFAULT_PREFERENCES) as (keyof Preferences)[]) {
    // An unreadable App Lock stays locked: a damaged setting must never open the records.
    if (!readable(key)) Object.assign(repaired, { [key]: key === 'appLock' ? true : DEFAULT_PREFERENCES[key] });
  }
  return repaired;
}

/** True when saving the patch would change nothing. */
export function samePreferences(current: Preferences, patch: Partial<Preferences>): boolean {
  return (Object.keys(patch) as (keyof Preferences)[]).every(key => JSON.stringify(patch[key]) === JSON.stringify(current[key]));
}

export function validatePreferences(value: Preferences): void {
  if (value.walletOrder !== undefined && (!Array.isArray(value.walletOrder) || value.walletOrder.some(id => typeof id !== 'string' || !id) || new Set(value.walletOrder).size !== value.walletOrder.length)) throw new Error('Invalid wallet order.');
  for (const key of REMEMBERED_WALLET_KEYS) if (value[key] !== undefined && (typeof value[key] !== 'string' || !value[key])) throw new Error('Invalid remembered wallet.');
  for (const key of BACKUP_DATE_KEYS) if (value[key] !== undefined && !isDate(value[key])) throw new Error('Invalid backup reminder date.');
  for (const key of ['hideAmounts', 'overviewBills', 'overviewThread', 'whatsNewSeen', 'newLookSeen', 'billNotices'] as const) if (value[key] !== undefined && typeof value[key] !== 'boolean') throw new Error('Invalid display setting.');
  if (value.limitWarnings !== undefined && (!value.limitWarnings || typeof value.limitWarnings !== 'object' || Object.keys(value.limitWarnings).sort().join() !== 'at80,at90,categories'
    || Object.values(value.limitWarnings).some(on => typeof on !== 'boolean'))) throw new Error('Invalid limit warning setting.');
  if (value.limitWarningsShown !== undefined && (!Array.isArray(value.limitWarningsShown) || value.limitWarningsShown.length > MAX_SHOWN_WARNINGS || value.limitWarningsShown.some(key => typeof key !== 'string'))) throw new Error('Invalid list of shown warnings.');
  if (value.lastWrapOpened !== undefined && !isDate(`${value.lastWrapOpened}-01`)) throw new Error('Invalid month wrap setting.');
  if (value.pocketFabrics !== undefined && (!value.pocketFabrics || typeof value.pocketFabrics !== 'object' || Array.isArray(value.pocketFabrics)
    || Object.entries(value.pocketFabrics).some(([style, fabric]) => !(THEME_STYLES as readonly string[]).includes(style) || !(POCKET_FABRICS as readonly unknown[]).includes(fabric)))) throw new Error('Invalid pocket fabric.');
  if (value.totalStyle !== undefined && !TOTAL_STYLES.includes(value.totalStyle)) throw new Error('Choose Pocket or Card.');
  if (value.appSize !== undefined && !APP_SIZES.includes(value.appSize)) throw new Error('Choose Auto, Compact or Comfortable.');
  if (value.quickSuggestionsSeen !== undefined && (!Array.isArray(value.quickSuggestionsSeen) || value.quickSuggestionsSeen.length > MAX_SUGGESTIONS_SEEN || value.quickSuggestionsSeen.some(key => typeof key !== 'string'))) throw new Error('Invalid list of quick add suggestions.');
  if (typeof value.appLock !== 'boolean') throw new Error('Invalid app lock setting.');
  if (typeof value.displayName !== 'string' || value.displayName.length > 60) throw new Error('Use a display name of 60 characters or fewer.');
  if (!THEME_STYLES.includes(value.themeStyle)) throw new Error('Choose Leather, Denim or Capiz.');
  if (!['light', 'dark', 'system'].includes(value.appearance)) throw new Error('Choose Light, Dark, or System.');
  if (typeof value.onboardingComplete !== 'boolean') throw new Error('Invalid introduction setting.');
  if (typeof value.showMonthlyLimitOnExpense !== 'boolean') throw new Error('Invalid monthly limit display setting.');
  if (!SOUND_PROFILES.includes(value.soundProfile)) throw new Error('Invalid sound profile.');
  if (!SOUND_STYLES.includes(value.soundStyle)) throw new Error('Invalid sound style.');
  if (typeof value.sounds !== 'boolean' || typeof value.haptics !== 'boolean') throw new Error('Invalid sound or vibration setting.');
}
