import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { Appearance, Pressable, Text, useColorScheme, View } from 'react-native';
import { useFonts } from 'expo-font';
import { SafeAreaView } from 'react-native-safe-area-context';
import { startMoneyPrivacy } from './money-privacy';
import { getPreferences, updatePreferences } from '../storage/preferences';
import { DEFAULT_PREFERENCES, resolveAppearance, samePreferences, type Preferences } from '../lib/preferences';
import { lastLook, LightColors, THEME_COLORS, type BulsaColors } from '../constants/bulsa';
import { DISPLAY_FONT_FILES } from '../constants/fonts';
import { LOOK_FONTS } from '../constants/type';

type ThemeState = { colors: BulsaColors; dark: boolean; preferences: Preferences; saving: boolean; error: string; save: (patch: Partial<Preferences>) => Promise<boolean> };
const ThemeContext = createContext<ThemeState>({ colors: LightColors, dark: false, preferences: DEFAULT_PREFERENCES, saving: false, error: '', save: async () => false });

// The look on its own. Saving any other setting (the last wallet, the wrap that was opened) changes
// the theme state above, and a part that only needs its colors must not redraw for that.
type Look = Pick<ThemeState, 'colors' | 'dark'>;
const LookContext = createContext<Look>({ colors: LightColors, dark: false });

// Saved without going through the theme, so tapping the pocket never redraws the whole app.
const startPrivacy = (saved: Preferences) => startMoneyPrivacy(!!saved.hideAmounts, async hideAmounts => { await updatePreferences({ hideAmounts }); });

export function BulsaThemeProvider({ children }: PropsWithChildren) {
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [error, setError] = useState(''), [loading, setLoading] = useState(true), [saving, setSaving] = useState(false);
  const alive = useRef(false), request = useRef(0), pending = useRef(false);
  // The newest saved settings. A save may start before the screen that asks for it is redrawn.
  const latest = useRef<Preferences | null>(null);
  const system = useColorScheme();
  const reload = useCallback(async () => {
    const version = ++request.current;
    setLoading(true); setError('');
    try { const next = await getPreferences(); if (alive.current && request.current === version) { latest.current = next; startPrivacy(next); setPreferences(next); } }
    catch (cause) { if (alive.current && request.current === version) setError(cause instanceof Error ? cause.message : 'Could not read settings.'); }
    finally { if (alive.current && request.current === version) setLoading(false); }
  }, []);
  useEffect(() => {
    alive.current = true;
    let active = true;
    const version = ++request.current;
    void getPreferences().then(next => { if (active && request.current === version) { latest.current = next; startPrivacy(next); setPreferences(next); } })
      .catch(cause => { if (active && request.current === version) setError(cause instanceof Error ? cause.message : 'Could not read settings.'); })
      .finally(() => { if (active && request.current === version) setLoading(false); });
    return () => { active = false; alive.current = false; };
  }, []);
  useEffect(() => {
    if (preferences) Appearance.setColorScheme(preferences.appearance === 'system' ? 'auto' : preferences.appearance);
  }, [preferences]);
  const dark = resolveAppearance(preferences?.appearance ?? 'light', system) === 'dark';
  const [fontsLoaded] = useFonts(DISPLAY_FONT_FILES);
  const themeStyle = preferences?.themeStyle ?? DEFAULT_PREFERENCES.themeStyle;
  // Colors and font travel together, so a new look needs one redraw and no screen is mounted again.
  const colors = useMemo<BulsaColors>(() => ({ ...THEME_COLORS[themeStyle][dark ? 'dark' : 'light'], font: fontsLoaded ? LOOK_FONTS[themeStyle] : undefined }), [themeStyle, dark, fontsLoaded]);
  const look = useMemo<Look>(() => ({ colors, dark }), [colors, dark]);
  useEffect(() => { lastLook.colors = colors; }, [colors]);
  async function save(patch: Partial<Preferences>) {
    if (pending.current || !latest.current) return false;
    // Nothing to change (the same wallet as last time): no write, and no redraw of the whole app.
    if (samePreferences(latest.current, patch)) { setError(''); return true; }
    pending.current = true; setSaving(true); setError('');
    try { const next = await updatePreferences(patch); latest.current = next; if (alive.current) setPreferences(next); return true; }
    catch (cause) { if (alive.current) setError(cause instanceof Error ? cause.message : 'Could not save settings.'); return false; }
    finally { pending.current = false; if (alive.current) setSaving(false); }
  }
  if (!preferences) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}><View style={{ padding: 24, gap: 16 }}>
    <Text style={{ color: colors.text, fontSize: 24 }}>Bulsa</Text>
    <Text accessibilityLiveRegion="polite" style={{ color: error ? colors.warning : colors.text, fontSize: 16 }}>{loading ? 'Reading your settings…' : error}</Text>
    {!loading && <Pressable accessibilityRole="button" onPress={() => void reload()} style={{ minHeight: 48, justifyContent: 'center' }}><Text style={{ color: colors.accent, fontSize: 18 }}>Try Again</Text></Pressable>}
  </View></SafeAreaView>;
  return <ThemeContext.Provider value={{ colors, dark, preferences, saving, error, save }}><LookContext.Provider value={look}>{children}</LookContext.Provider></ThemeContext.Provider>;
}
/** The look and every setting. For colors alone use useBulsaLook. */
export function useBulsaTheme() { return useContext(ThemeContext); }
/** The colors, and whether they are the dark ones. */
export function useBulsaLook() { return useContext(LookContext); }
export function useBulsaStyles<T>(factory: (colors: BulsaColors) => T): T {
  const { colors } = useBulsaLook();
  return useMemo(() => factory(colors), [factory, colors]);
}
