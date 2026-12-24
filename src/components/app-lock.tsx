import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { AppState, BackHandler, Modal, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { shouldLock } from '../lib/app-lock';
import { unlock } from '../services/app-lock';
import { BulsaButton } from './bulsa-button';
import { useUI } from './bulsa-form';
import { IconTile } from './bulsa-ui';

const LOCK_ICON = { ios: 'lock', android: 'lock', web: 'lock' } as const;

function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const ui = useUI();
  const { colors: C } = useBulsaTheme();
  const checking = useRef(false);
  const [busy, setBusy] = useState(true);
  const check = useCallback(async () => {
    if (checking.current) return;
    checking.current = true;
    setBusy(true);
    const passed = await unlock();
    checking.current = false;
    if (passed) onUnlock(); else setBusy(false);
  }, [onUnlock]);
  // The phone's prompt opens by itself; Unlock is there for a second try.
  useEffect(() => {
    void SplashScreen.hideAsync().catch(() => {});
    const first = setTimeout(() => void check(), 0);
    return () => clearTimeout(first);
  }, [check]);
  return <SafeAreaView style={{ flex: 1, backgroundColor: C.background, justifyContent: 'center', padding: 24, gap: 16 }}>
    <View style={{ alignItems: 'center', gap: 12 }}>
      <IconTile icon={LOCK_ICON} size={56} />
      <Text accessibilityRole="header" style={[ui.title, { textAlign: 'center' }]}>Bulsa Is Locked</Text>
      <Text style={[ui.body, { textAlign: 'center' }]}>Use your fingerprint, face or phone PIN to open it.</Text>
    </View>
    <BulsaButton title="Unlock" disabled={busy} onPress={() => void check()} />
  </SafeAreaView>;
}

// Locks Bulsa at start and after 30 seconds away, when App Lock is on.
export function AppLock({ children }: PropsWithChildren) {
  const { preferences: { appLock } } = useBulsaTheme();
  // Nothing behind the lock is drawn until the first unlock.
  const [opened, setOpened] = useState(!appLock);
  const [locked, setLocked] = useState(false);
  const leftAt = useRef<number | null>(null);
  useEffect(() => {
    leftAt.current = null;
    if (!appLock) return;
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'background') leftAt.current = Date.now();
      if (state !== 'active') return;
      if (shouldLock(leftAt.current, Date.now())) setLocked(true);
      leftAt.current = null;
    });
    return () => subscription.remove();
  }, [appLock]);
  // Time spent typing the phone PIN is not time away.
  const open = useCallback(() => { leftAt.current = null; setOpened(true); setLocked(false); }, []);
  if (!opened) return <LockScreen onUnlock={open} />;
  return <>
    {children}
    {/* A Modal, so it also covers an open popup. What was typed underneath stays. */}
    {locked && <Modal visible animationType="none" onRequestClose={() => BackHandler.exitApp()}><LockScreen onUnlock={open} /></Modal>}
  </>;
}
