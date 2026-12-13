import { useCallback, useSyncExternalStore } from 'react';
import { useFocusEffect } from 'expo-router';
import type { SharedResource } from './shared-store';

export { createSharedFamily, createSharedResource, refreshAllSharedData, type SharedResource } from './shared-store';

// The screen side of the shared store. When the screen gains focus it shows the copy at once;
// only if the database changed since that copy was read does it re-read, and it waits until the
// new screen has been drawn (next frame), so a tap is never held up by reading or redrawing.
export function useSharedResource<T>(resource: SharedResource<T>) {
  const snapshot = useSyncExternalStore(resource.subscribe, resource.get, resource.get);
  const reload = useCallback(async (_quiet?: boolean) => { await resource.refresh(); }, [resource]);
  useFocusEffect(useCallback(() => {
    // Nothing to show yet: read right away.
    if (!resource.get().loaded) { void resource.refreshIfStale(); return; }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const frame = requestAnimationFrame(() => { timer = setTimeout(() => { void resource.refreshIfStale(); }, 0); });
    return () => { cancelAnimationFrame(frame); if (timer) clearTimeout(timer); };
  }, [resource]));
  const hasData = snapshot.loaded;
  return {
    data: snapshot.data,
    // "loading" only while there is nothing to show yet; later refreshes are quiet.
    loading: !hasData && (snapshot.loading || !snapshot.error),
    loaded: hasData,
    // With nothing to show, a failed read replaces the screen (with Try Again).
    error: hasData ? '' : snapshot.error,
    // With a copy showing, a failed refresh keeps the screen and reports this small message instead.
    staleError: hasData ? snapshot.error : '',
    reload,
  };
}
