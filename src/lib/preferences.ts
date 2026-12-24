import { POCKET_FABRICS, type PocketFabric } from '../types/daily';
import type { Ledger } from '../types/wallet';
import { validateDate } from './validation';

export const SOUND_PROFILES = ['minimal', 'balanced', 'immersive'] as const;
export type SoundProfile = typeof SOUND_PROFILES[number];
// What the cues sound like: Refined (soft ticks, default) or Classic (the original tones).
export const SOUND_STYLES = ['refined', 'classic'] as const;
export type SoundStyle = typeof SOUND_STYLES[number];

// The two looks: Stitched leather (default) and Denim pocket.
export const THEME_STYLES = ['stitched', 'denim'] as const;
export type ThemeStyle = typeof THEME_STYLES[number];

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
  // Each look remembers its own pocket fabric.
  pocketFabrics?: Partial<Record<ThemeStyle, PocketFabric>>;
  // The newest month wrap that was opened (YYYY-MM), and whether the 3.0.0 card was closed.
  lastWrapOpened?: string; whatsNewSeen?: boolean;
};
export const REMEMBERED_WALLET_KEYS = ['lastExpenseWalletId', 'lastIncomeWalletId', 'lastTransferFromId', 'lastTransferToId'] as const;
export const BACKUP_DATE_KEYS = ['lastBackupDate', 'backupReminderAfter'] as const;
export const OPTIONAL_KEYS: readonly string[] = ['walletOrder', ...REMEMBERED_WALLET_KEYS, ...BACKUP_DATE_KEYS, 'hideAmounts', 'pocketFabrics', 'lastWrapOpened', 'whatsNewSeen'];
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
  for (const key of ['hideAmounts', 'whatsNewSeen'] as const) if (value[key] !== undefined && typeof value[key] !== 'boolean') throw new Error('Invalid display setting.');
  if (value.lastWrapOpened !== undefined && !isDate(`${value.lastWrapOpened}-01`)) throw new Error('Invalid month wrap setting.');
  if (value.pocketFabrics !== undefined && (!value.pocketFabrics || typeof value.pocketFabrics !== 'object' || Array.isArray(value.pocketFabrics)
    || Object.entries(value.pocketFabrics).some(([style, fabric]) => !(THEME_STYLES as readonly string[]).includes(style) || !(POCKET_FABRICS as readonly unknown[]).includes(fabric)))) throw new Error('Invalid pocket fabric.');
  if (typeof value.appLock !== 'boolean') throw new Error('Invalid app lock setting.');
  if (typeof value.displayName !== 'string' || value.displayName.length > 60) throw new Error('Use a display name of 60 characters or fewer.');
  if (!THEME_STYLES.includes(value.themeStyle)) throw new Error('Choose Stitched leather or Denim pocket.');
  if (!['light', 'dark', 'system'].includes(value.appearance)) throw new Error('Choose Light, Dark, or System.');
  if (typeof value.onboardingComplete !== 'boolean') throw new Error('Invalid introduction setting.');
  if (typeof value.showMonthlyLimitOnExpense !== 'boolean') throw new Error('Invalid monthly limit display setting.');
  if (!SOUND_PROFILES.includes(value.soundProfile)) throw new Error('Invalid sound profile.');
  if (!SOUND_STYLES.includes(value.soundStyle)) throw new Error('Invalid sound style.');
  if (typeof value.sounds !== 'boolean' || typeof value.haptics !== 'boolean') throw new Error('Invalid sound or vibration setting.');
}
