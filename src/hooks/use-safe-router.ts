import { useNavigation, useRouter, type Href } from 'expo-router';
import { useMemo } from 'react';

// One tap opens one screen, without making the next screen wait.
// - A tap claims the lock. The lock frees as soon as the navigation state changes
//   (`releaseNavigationLock`, called from the root layout), so the new screen responds at once.
// - A screen that is no longer focused (it was covered or left) cannot navigate, so a second
//   tap that lands during the transition never pushes a duplicate.
// - If a navigation changes nothing (for example, going to the route already shown), the lock
//   frees after a short fallback.
const FALLBACK_RELEASE_MS = 400;
let busy = false;
let fallback: ReturnType<typeof setTimeout> | undefined;

export function releaseNavigationLock() {
  busy = false;
  if (fallback) clearTimeout(fallback);
  fallback = undefined;
}

function claim(isFocused: () => boolean) {
  if (busy || !isFocused()) return false;
  busy = true;
  fallback = setTimeout(releaseNavigationLock, FALLBACK_RELEASE_MS);
  return true;
}

/** Test hook: lets checks run several navigations in a row. */
export const resetNavigationLock = releaseNavigationLock;

export function useSafeRouter() {
  const router = useRouter();
  const navigation = useNavigation();
  return useMemo(() => {
    // Imperative check: reads the live navigation state, also while this screen is frozen.
    const focused = () => navigation.isFocused();
    return {
      ...router,
      push: (href: Href) => { if (claim(focused)) router.push(href); },
      navigate: (href: Href) => { if (claim(focused)) router.navigate(href); },
      replace: (href: Href) => { if (claim(focused)) router.replace(href); },
      // From a screen above the tabs, return to the existing tab bar and show this tab,
      // instead of opening a second copy of the whole app on top.
      goToTab: (href: Href) => { if (claim(focused)) router.dismissTo(href); },
    };
  }, [router, navigation]);
}
