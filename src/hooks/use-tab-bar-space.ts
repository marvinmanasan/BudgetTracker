import { usePathname } from 'expo-router';
import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { Keyboard } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Air between the tab bar and the last item of a page. */
export const TAB_BAR_AIR = 16;
/** Air between the tab bar and a message above it. */
const MESSAGE_AIR = 12;

/** True inside the four tabs. A screen opened over them is outside. */
export const InTabs = createContext(false);

// From the bottom of the window to the top of the bar. It grows to two rows with large text.
let barTop = 0;
const listeners = new Set<() => void>();
/** Called by the tab bar, so pages and messages always end above it. */
export function setTabBarTop(height: number) {
  if (height === barTop) return;
  barTop = height;
  listeners.forEach(listener => listener());
}
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const read = () => barTop;
const useTabBarTop = () => useSyncExternalStore(subscribe, read, read);

/** The room the floating bar covers at the bottom of a tab, with its air. 0 on screens outside the tabs. */
export function useTabBarSpace(): number {
  const top = useTabBarTop();
  return useContext(InTabs) ? top + TAB_BAR_AIR : 0;
}

/** Where a message sits that belongs to the tabs. */
export const useAboveTabBar = () => useTabBarTop() + MESSAGE_AIR;

const TABS = new Set(['/', '/wallets', '/budgets', '/activity']);
/** Where a message of the root layout sits: just above the tab bar, or on another screen above the pinned bottom buttons (about 88 dp), never covering them. */
export function useMessageBottom(): number {
  const above = useAboveTabBar(), pinned = useSafeAreaInsets().bottom + 96;
  return TABS.has(usePathname()) && above > MESSAGE_AIR ? above : Math.max(pinned, above);
}

export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return open;
}
