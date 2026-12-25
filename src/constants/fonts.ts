import { Bitter_700Bold } from '@expo-google-fonts/bitter/700Bold';
import { FamiljenGrotesk_700Bold } from '@expo-google-fonts/familjen-grotesk/700Bold';
import { loadAsync } from 'expo-font';
import type { DisplayFont } from './type';

export const DISPLAY_FONT_FILES: Record<DisplayFont, number> = { FamiljenGrotesk: FamiljenGrotesk_700Bold, Bitter: Bitter_700Bold };

/** Loads both looks' fonts at app start, so changing the look never waits. `async` for the APK build, see preloadEmojiFont. */
export async function preloadDisplayFonts() { try { await loadAsync(DISPLAY_FONT_FILES); } catch {} }
