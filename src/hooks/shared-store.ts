// Shared, preloaded copies of storage reads (records, savings, limits, plans, choices...).
// Every screen shows the last copy at once and refreshes it quietly when it gains focus,
// so switching tabs never waits on "Reading your records…". Money stays safe: every save
// still re-checks the latest balances in storage, and a changed balance asks for a refresh.

// loaded: a read has succeeded at least once. Tracked apart from data, because a
// successful read can legitimately be null (for example "no monthly limit set").
type Snapshot<T> = { data: T | null; loaded: boolean; error: string; loading: boolean };

export type SharedResource<T> = {
  get: () => Snapshot<T>;
  subscribe: (listener: () => void) => () => void;
  refresh: () => Promise<void>;
  preload: () => Promise<void>;
};

const everyResource = new Set<SharedResource<unknown>>();

export function createSharedResource<T>(load: () => Promise<T>, fallbackError: string): SharedResource<T> {
  // loading starts true: nothing has been read yet.
  let snapshot: Snapshot<T> = { data: null, loaded: false, error: '', loading: true };
  let version = 0;
  let inflight: Promise<void> | null = null;
  const listeners = new Set<() => void>();
  const set = (next: Partial<Snapshot<T>>) => {
    snapshot = { ...snapshot, ...next };
    listeners.forEach(listener => listener());
  };
  function refresh(): Promise<void> {
    const current = ++version;
    set({ loading: true });
    const run = load()
      .then(data => { if (current === version) set({ data, loaded: true, error: '' }); })
      .catch(cause => { if (current === version) set({ error: cause instanceof Error ? cause.message : fallbackError }); })
      .finally(() => { if (current === version) { set({ loading: false }); inflight = null; } });
    inflight = run;
    return run;
  }
  const resource: SharedResource<T> = {
    get: () => snapshot,
    subscribe: listener => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    refresh,
    // Start a read only when there is no copy and none is running (used at app start).
    preload: () => inflight ?? (!snapshot.loaded ? refresh() : Promise.resolve()),
  };
  everyResource.add(resource as SharedResource<unknown>);
  return resource;
}

// One shared resource per key (for example per month), created on first use.
export function createSharedFamily<T>(load: (key: string) => Promise<T>, fallbackError: string) {
  const members = new Map<string, SharedResource<T>>();
  return (key: string) => {
    let member = members.get(key);
    if (!member) { member = createSharedResource(() => load(key), fallbackError); members.set(key, member); }
    return member;
  };
}

// After a change that touches several kinds of data (restore, reset, undo, categories),
// refresh every copy that has been read, so no screen keeps an old one.
export function refreshAllSharedData() {
  return Promise.all([...everyResource].filter(resource => resource.get().loaded).map(resource => resource.refresh()));
}
