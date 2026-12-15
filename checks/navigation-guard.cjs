// Double-tap guard (src/hooks/use-safe-router.ts): one tap opens one screen, and the next
// screen can navigate at once (no fixed wait after every navigation).
const assert = require('node:assert/strict');
const { createLoader } = require('./load-typescript.cjs');

(async () => {
  const calls = [];
  let focused = true;
  const router = {
    push: href => calls.push(['push', href]), navigate: href => calls.push(['navigate', href]),
    replace: href => calls.push(['replace', href]), dismissTo: href => calls.push(['dismissTo', href]),
    back: () => calls.push(['back']),
  };
  const load = createLoader({
    'expo-router': { useRouter: () => router, useNavigation: () => ({ isFocused: () => focused }) },
    react: { useMemo: build => build() },
  });
  const { useSafeRouter, releaseNavigationLock } = load('src/hooks/use-safe-router.ts');
  const safe = useSafeRouter();

  // A fast double tap (or a second button) before the navigation lands opens one screen.
  safe.push('/entry'); safe.push('/entry'); safe.navigate('/settings');
  assert.deepEqual(calls, [['push', '/entry']], 'Second tap before the navigation lands is ignored');

  // The navigation landed (state changed): the next tap works at once, with no 700 ms wait.
  releaseNavigationLock();
  safe.replace('/transfer');
  assert.deepEqual(calls.at(-1), ['replace', '/transfer'], 'Next navigation works right after the state change');

  // A screen that is no longer focused (covered by the new screen) cannot push again.
  releaseNavigationLock();
  focused = false;
  safe.push('/entry');
  assert.equal(calls.length, 2, 'A covered screen cannot navigate');

  // Back on that screen, it navigates at once; goToTab returns to the existing tab bar.
  focused = true;
  safe.goToTab('/wallets');
  assert.deepEqual(calls.at(-1), ['dismissTo', '/wallets']);

  // A navigation that changes nothing still frees the guard after a short fallback.
  await new Promise(resolve => setTimeout(resolve, 450));
  safe.push('/backup');
  assert.deepEqual(calls.at(-1), ['push', '/backup'], 'Fallback frees the guard when no state change arrives');

  // Back is never blocked.
  safe.back();
  assert.deepEqual(calls.at(-1), ['back']);
  releaseNavigationLock();
  console.log('Navigation guard checks passed: double tap opens one screen, next screen responds at once, covered screens blocked, no-op fallback, Back unblocked.');
})().catch(error => { console.error(error); process.exit(1); });
