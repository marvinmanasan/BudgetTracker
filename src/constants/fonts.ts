import { Bitter_700Bold } from '@expo-google-fonts/bitter/700Bold';
import { FamiljenGrotesk_700Bold } from '@expo-google-fonts/familjen-grotesk/700Bold';
import { loadAsync } from 'expo-font';
import type { DisplayFont } from './type';

// Figtree SemiBold with a peso sign, which Figtree does not have. Made by scripts/generate-peso-font.cjs.
const FigtreePeso = require('../../assets/fonts/figtree-peso-600.ttf') as number;

export const DISPLAY_FONT_FILES: Record<DisplayFont, number> = { FamiljenGrotesk: FamiljenGrotesk_700Bold, Bitter: Bitter_700Bold, FigtreePeso };

/** Loads every look's font at app start, so changing the look never waits. `async` for the APK build, see preloadEmojiFont. */
export async function preloadDisplayFonts() { try { await loadAsync(DISPLAY_FONT_FILES); } catch {} }
