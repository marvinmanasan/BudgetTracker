import { DarkTheme, DefaultTheme, ThemeProvider, Stack, useNavigationContainerRef, usePathname, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useLayoutEffect } from 'react';
import { View } from 'react-native';
import { BulsaThemeProvider, useBulsaLook, useBulsaTheme } from '@/hooks/use-bulsa-theme';
import { AppLock } from '@/components/app-lock';
import { CrashScreen } from '@/components/crash-screen';
import { preloadEmojiFont } from '@/components/emoji-glyph';
import { preloadDisplayFonts } from '@/constants/fonts';
import { screenShown } from '@/hooks/money-moved';
import { startPatchCheck } from '@/hooks/patch-check';
import { preloadAppData } from '@/hooks/preload-app-data';
import { SavedToastHost } from '@/components/saved-toast';
import { SavingsUndoHost } from '@/components/savings-undo';
import { releaseNavigationLock } from '@/hooks/use-safe-router';
import { preloadFeedback, setFeedbackSettings } from '@/services/feedback';
import { clearSharedPictures } from '@/services/share-picture';

// Keep the splash screen up while settings and records are read, then show the app ready.
// The data reads start right away, in parallel with the settings read.
void SplashScreen.preventAutoHideAsync().catch(() => {});
const preload = Promise.all([preloadAppData(), preloadEmojiFont(), preloadDisplayFonts()]);
// Never hold the splash longer than this, even on a very slow read (that screen then shows its own state).
const SPLASH_LIMIT_MS = 3000;
// If settings fail to load, Navigation never mounts: hide the splash so their error and Try Again show.
const splashFallback = setTimeout(() => { void SplashScreen.hideAsync().catch(() => {}); }, SPLASH_LIMIT_MS);

function Navigation() {
  const { colors: LightColors, dark, preferences } = useBulsaTheme();
  // Sound and vibration follow the saved settings.
  useEffect(() => {
    setFeedbackSettings(preferences);
    const idle = requestIdleCallback(preloadFeedback);
    return () => cancelIdleCallback(idle);
  }, [preferences]);
  useEffect(() => {
    let done = false;
    const hide = () => { if (done) return; done = true; clearTimeout(splashFallback); void SplashScreen.hideAsync().catch(() => {}); };
    void preload.finally(hide);
    const limit = setTimeout(hide, SPLASH_LIMIT_MS);
    return () => clearTimeout(limit);
  }, []);
  // A finished navigation frees the double-tap guard, so the new screen responds at once.
  // The pocket plays "money moved" only on the screen the user lands on.
  const path = usePathname();
  useLayoutEffect(() => { screenShown(path); }, [path]);
  // Quietly, once the phone is idle: new patches, and a shared picture left behind by an early close.
  useEffect(() => {
    const idle = requestIdleCallback(clearSharedPictures), stop = startPatchCheck();
    return () => { cancelIdleCallback(idle); stop(); };
  }, []);
  const navigationRef = useNavigationContainerRef();
  useEffect(() => navigationRef.addListener('state', releaseNavigationLock), [navigationRef]);
  const base = dark ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: LightColors.background,
      card: LightColors.surface,
      text: LightColors.text,
      primary: LightColors.accent,
      border: LightColors.track,
    },
  };
  return (
    <ThemeProvider value={navigationTheme}>
      {/* Going back, the old screen is gone just before the next one is drawn. Without this color that moment is white. */}
      <View style={{ flex: 1, backgroundColor: LightColors.background }}>
        {/* A slide of 0.2 s. Android's own one takes 0.45 s, and every screen felt late with it. */}
        {/* Android drops the old screen's content before the slide back starts, so that slide shows an empty page.
            Once a screen is open it is set to fade, which shows the screen under it at once. */}
        <Stack screenOptions={{ headerShown: false, animation: 'ios_from_right' }}
          screenListeners={({ navigation }) => ({ transitionEnd: event => {
            if (!(event.data as { closing?: boolean } | undefined)?.closing) navigation.setOptions({ animation: 'fade' });
          } })}>
          <Stack.Screen name="(tabs)" />
        </Stack>
      </View>
      <SavedToastHost />
      <SavingsUndoHost />
    </ThemeProvider>
  );
}

// Outside the lock: a locked start draws no Navigation, and its clock and battery icons must still
// be readable when Bulsa and the phone use different appearances.
function ThemedStatusBar() { return <StatusBar style={useBulsaLook().dark ? 'light' : 'dark'} />; }

export default function RootLayout() { return <BulsaThemeProvider><ThemedStatusBar /><AppLock><Navigation /></AppLock></BulsaThemeProvider>; }

// Without this, an unexpected drawing error closes the released app with no explanation.
export function ErrorBoundary({ retry }: ErrorBoundaryProps) { return <CrashScreen retry={() => void retry()} />; }
