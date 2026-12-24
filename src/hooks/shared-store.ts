import { dataVersion } from '../storage/data-version';

// Shared, preloaded copies of storage reads (records, savings, limits, plans, choices...).
// Every screen shows the last copy at once. A copy is re-read only when the database changed
// since it was read (a save, delete, undo...), never on a plain tab switch, and screens redraw
// only when a read returns different data. Money stays safe: every save still re-checks the
// latest balances in storage, and a changed balance asks for a refresh.

// loaded: a read has succeeded at least once. Tracked apart from data, because a
// successful read can legitimately be null (for example "no monthly limit set").
type Snapshot<T> = { data: T | null; loaded: boolean; error: string; loading: boolean };

export type SharedResource<T> = {
  get: () => Snapshot<T>;
  subscribe: (listener: () => void) => () => void;
  /** Always re-read (after restore, reset, a failed read, Try Again). */
  refresh: () => Promise<void>;
  /** Re-read only if the database (or the resource's stamp) changed since this copy was read, or there is no good copy. */
  refreshIfStale: () => Promise<void>;
  preload: () => Promise<void>;
};

const everyResource = new Set<SharedResource<unknown>>();

// Cheap "did anything change?" test for read results (plain JSON data from SQLite).
function same(a: unknown, b: unknown) {
  if (a === b) return true;
  try { return JSON.stringify(a) === JSON.stringify(b); } catch { return false; }
}

// stamp: anything besides the database that a read depends on, such as the current month.
export function createSharedResource<T>(load: () => Promise<T>, fallbackError: string, stamp: () => string = () => ''): SharedResource<T> {
  const version = () => `${dataVersion()}|${stamp()}`;
  // loading starts true: nothing has been read yet.
  let snapshot: Snapshot<T> = { data: null, loaded: false, error: '', loading: true };
  let request = 0;
  let readAt = ''; // database version the current copy was read at
  let inflight: Promise<void> | null = null;
  const listeners = new Set<() => void>();
  // Tell screens only when something they show actually changed (each notice redraws them).
  const set = (next: Partial<Snapshot<T>>) => {
    const changed = (Object.keys(next) as (keyof Snapshot<T>)[]).some(key => snapshot[key] !== next[key]);
    if (!changed) return;
    snapshot = { ...snapshot, ...next };
    listeners.forEach(listener => listener());
  };
  function refresh(): Promise<void> {
    const current = ++request;
    // The copy counts as read at the version when the read started: a save that lands while it
    // runs makes it stale, so the next look re-reads. (A loader's own first-time write, such as
    // creating this month's limit, just causes one extra quiet re-read later.)
    const startedAt = version();
    // "Loading" matters only while there is nothing to show; a quiet refresh changes nothing on screen.
    if (!snapshot.loaded) set({ loading: true });
    const run = load()
      .then(data => {
        if (current !== request) return;
        readAt = startedAt;
        // The result and "loading finished" go out in one notice: two notices redrew every
        // subscribed screen twice per read (Activity redrew 3 extra times at startup).
        set(snapshot.loaded && same(snapshot.data, data) ? { error: '', loading: false } : { data, loaded: true, error: '', loading: false });
      })
      .catch(cause => { if (current === request) set({ error: cause instanceof Error ? cause.message : fallbackError, loading: false }); })
      .finally(() => { if (current === request) inflight = null; });
    inflight = run;
    return run;
  }
  const resource: SharedResource<T> = {
    get: () => snapshot,
    subscribe: listener => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    refresh,
    refreshIfStale: () => {
      if (inflight) return inflight;
      return !snapshot.loaded || !!snapshot.error || readAt !== version() ? refresh() : Promise.resolve();
    },
    // Start a read only when there is no copy and none is running (used at app start).
    preload: () => inflight ?? (!snapshot.loaded ? refresh() : Promise.resolve()),
  };
  everyResource.add(resource as SharedResource<unknown>);
  return resource;
}

// One shared resource per key (for example per month), created on first use.
export function createSharedFamily<T>(load: (key: string) => Promise<T>, fallbackError: string, stamp?: () => string) {
  const members = new Map<string, SharedResource<T>>();
  return (key: string) => {
    let member = members.get(key);
    if (!member) { member = createSharedResource(() => load(key), fallbackError, stamp); members.set(key, member); }
    return member;
  };
}

// After a change that touches several kinds of data (restore, reset, undo, categories),
// refresh every copy that has been read, so no screen keeps an old one.
export function refreshAllSharedData() {
  return Promise.all([...everyResource].filter(resource => resource.get().loaded).map(resource => resource.refresh()));
}
