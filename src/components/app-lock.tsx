import { useGlobalSearchParams, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { AppState, BackHandler, Modal, StyleSheet, Text, View } from 'react-native';
import { useBulsaLook, useBulsaTheme } from '../hooks/use-bulsa-theme';
import { FitView, SafeArea } from '../hooks/use-fit';
import { useResponsive } from '../hooks/use-responsive';
import { shouldLock } from '../lib/app-lock';
import { hideFromRecents, setRecordsCovered, unlock } from '../services/app-lock';
import { BulsaButton } from './bulsa-button';
import { useUI } from './bulsa-form';
import { PageGrain } from './bulsa-screen';
import { BulsaSymbol } from './bulsa-symbol';
import { PocketPicture } from './pocket-picture';

const LOCK_ICON = { ios: 'lock', android: 'lock', web: 'lock' } as const;

function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const ui = useUI();
  const { colors: C } = useBulsaLook(), { screenPadding, fontScale } = useResponsive();
  // Opened for one form, such as from the app icon's menu: say what waits behind the lock.
  const { type } = useGlobalSearchParams(), adding = usePathname() !== '/entry' ? null : type === 'income' ? 'income' : 'expense';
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
  return <SafeArea style={{ backgroundColor: C.background }}>
    <PageGrain />
    <View style={{ flex: 1, justifyContent: 'space-between', paddingHorizontal: screenPadding, paddingVertical: 24, gap: 24 }}>
    <Text style={{ textAlign: 'center', fontSize: 17, lineHeight: 24, fontWeight: '700', color: C.accent }}>bulsa</Text>
    <View style={{ alignItems: 'center', gap: 12 }}>
      {/* Large text needs the room more than the picture does. */}
      <PocketPicture height={fontScale > 1.3 ? 110 : 170}>
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <View style={{ width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface }}>
            <BulsaSymbol name={LOCK_ICON} size={32 / Math.max(1, fontScale / 1.5)} tintColor={C.accent} accessible={false} />
          </View>
        </View>
      </PocketPicture>
      <Text accessibilityRole="header" style={[ui.title, { textAlign: 'center', marginTop: 12 }]}>Bulsa Is Locked</Text>
      <Text style={[ui.body, { textAlign: 'center', maxWidth: 280 }]}>{adding ? `Unlock to add ${adding === 'expense' ? 'an expense' : 'income'}. Your amounts stay hidden until then.` : 'Use your fingerprint, face or phone PIN to open it.'}</Text>
    </View>
    <View style={{ gap: 12 }}>
      <BulsaButton title="Unlock" disabled={busy} onPress={() => void check()} />
      {adding && <BulsaButton secondary title="Back to Home Screen" onPress={() => BackHandler.exitApp()} />}
    </View>
    </View>
  </SafeArea>;
}

// Locks Bulsa at start and after 30 seconds away, when App Lock is on.
export function AppLock({ children }: PropsWithChildren) {
  const { preferences: { appLock }, colors: C } = useBulsaTheme();
  // Nothing behind the lock is drawn until the first unlock.
  const [opened, setOpened] = useState(!appLock);
  const [locked, setLocked] = useState(false);
  // Covers the records from the moment Bulsa leaves the front, so none show on return while
  // the time away is checked.
  const [covered, setCovered] = useState(false);
  const leftAt = useRef<number | null>(null);
  // Counts returns, so waiting popups are released even if leaving and returning are drawn as one change.
  const [returns, setReturns] = useState(0);
  useEffect(() => { void hideFromRecents(appLock); }, [appLock]);
  useEffect(() => {
    leftAt.current = null;
    if (!appLock) return;
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'background') { leftAt.current = Date.now(); setCovered(true); setRecordsCovered(true); }
      if (state !== 'active') return;
      if (shouldLock(leftAt.current, Date.now())) setLocked(true);
      setCovered(false);
      setReturns(count => count + 1);
      leftAt.current = null;
    });
    return () => subscription.remove();
  }, [appLock]);
  // Popups that were waiting may open once the cover and the lock are gone.
  useEffect(() => { setRecordsCovered(appLock && (covered || locked)); }, [appLock, covered, locked, returns]);
  // Time spent typing the phone PIN is not time away.
  const open = useCallback(() => { leftAt.current = null; setOpened(true); setLocked(false); }, []);
  if (!opened) return <LockScreen onUnlock={open} />;
  return <>
    {children}
    {/* The plain view is drawn in the first frame after a return. The Modal opens a moment later
        and also covers an open popup. What was typed underneath stays. */}
    {appLock && (covered || locked) && <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: C.background }]} />
      <Modal visible animationType="none" onRequestClose={() => { if (locked) BackHandler.exitApp(); }}>
        {locked ? <FitView><LockScreen onUnlock={open} /></FitView> : <View style={{ flex: 1, backgroundColor: C.background }} />}
      </Modal>
    </>}
  </>;
}
