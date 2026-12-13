import { useCallback, useSyncExternalStore } from 'react';
import { useFocusEffect } from 'expo-router';
import type { SharedResource } from './shared-store';

export { createSharedFamily, createSharedResource, refreshAllSharedData, type SharedResource } from './shared-store';

// The screen side of the shared store: read a copy and refresh it quietly whenever the screen gains focus.
export function useSharedResource<T>(resource: SharedResource<T>) {
  const snapshot = useSyncExternalStore(resource.subscribe, resource.get, resource.get);
  const reload = useCallback(async (_quiet?: boolean) => { await resource.refresh(); }, [resource]);
  useFocusEffect(useCallback(() => { void resource.refresh(); }, [resource]));
  const hasData = snapshot.data !== null;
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
