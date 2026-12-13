import { useRouter, type Href } from 'expo-router';
import { useMemo } from 'react';

// One tap opens one screen. A fast double tap (or two taps on different buttons) within
// this window is ignored, so no screen is ever pushed twice. Shared by every screen.
const TAP_LOCK_MS = 700;
let lastNavigation = 0;

function claim() {
  const now = Date.now();
  if (now - lastNavigation < TAP_LOCK_MS) return false;
  lastNavigation = now;
  return true;
}

/** Test hook: lets checks run several navigations in a row. */
export function resetNavigationLock() { lastNavigation = 0; }

export function useSafeRouter() {
  const router = useRouter();
  return useMemo(() => ({
    ...router,
    push: (href: Href) => { if (claim()) router.push(href); },
    navigate: (href: Href) => { if (claim()) router.navigate(href); },
    replace: (href: Href) => { if (claim()) router.replace(href); },
    // From a screen above the tabs, return to the existing tab bar and show this tab,
    // instead of opening a second copy of the whole app on top.
    goToTab: (href: Href) => { if (claim()) router.dismissTo(href); },
  }), [router]);
}
