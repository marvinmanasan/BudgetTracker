// Shared, preloaded data copies (src/hooks/shared-store.ts): what tabs show instantly.
const assert = require('node:assert/strict');
const { createLoader } = require('./load-typescript.cjs');
const tick = () => new Promise(resolve => setImmediate(resolve));

(async () => {
  const load = createLoader();
  const { createSharedResource, createSharedFamily, refreshAllSharedData } = load('src/hooks/shared-store.ts');
  const { bumpDataVersion } = load('src/storage/data-version.ts');

  // Starts empty and loading; preload reads once, and a second preload reuses the copy.
  let reads = 0, fail = false;
  const ledger = createSharedResource(async () => { reads++; if (fail) throw new Error('Disk busy'); return { n: reads }; }, 'fallback');
  assert.deepEqual(ledger.get(), { data: null, loaded: false, error: '', loading: true });
  await ledger.preload();
  assert.equal(reads, 1); assert.deepEqual(ledger.get().data, { n: 1 }); assert.equal(ledger.get().loading, false);
  await ledger.preload();
  assert.equal(reads, 1, 'Preload never re-reads an existing copy');

  // Listeners hear every change; a quiet refresh keeps the old copy until the new one arrives.
  let heard = 0; const stop = ledger.subscribe(() => heard++);
  const running = ledger.refresh();
  assert.deepEqual(ledger.get().data, { n: 1 }, 'Old copy stays visible while refreshing');
  await running;
  assert.deepEqual(ledger.get().data, { n: 2 }); assert.equal(heard, 1, 'A quiet refresh redraws once, for the new data only (no loading flash)'); stop();

  // A failed refresh keeps the copy and reports the error; the next success clears it.
  fail = true; await ledger.refresh();
  assert.deepEqual(ledger.get().data, { n: 2 }); assert.equal(ledger.get().error, 'Disk busy');
  fail = false; await ledger.refresh();
  assert.equal(ledger.get().error, ''); assert.deepEqual(ledger.get().data, { n: 4 });

  // Only the newest of overlapping refreshes wins.
  let release, held = true; const slow = createSharedResource(() => held ? new Promise(resolve => { release = resolve; }) : Promise.resolve('later'), 'x');
  const first = slow.refresh(); const firstRelease = release;
  const second = slow.refresh(); const secondRelease = release;
  secondRelease('new'); await second; firstRelease('old'); await first;
  assert.equal(slow.get().data, 'new', 'A late older read never overwrites a newer one');
  held = false;

  // Families: one copy per key.
  const months = []; const family = createSharedFamily(async month => { months.push(month); return month; }, 'x');
  assert.equal(family('2026-12'), family('2026-12'));
  assert.notEqual(family('2026-12'), family('2026-11'));
  await family('2026-12').preload();
  assert.deepEqual(months, ['2026-12']);

  // A successful read of null (for example no monthly limit) counts as loaded: no endless loading.
  let nullReads = 0; const noLimit = createSharedResource(async () => { nullReads++; return null; }, 'x');
  await noLimit.preload(); await noLimit.preload();
  assert.equal(noLimit.get().loaded, true); assert.equal(nullReads, 1, 'A null result is a real copy, not a missing one');

  // Refresh-all re-reads only copies that were read before (not unopened months).
  const before = reads; await refreshAllSharedData(); await tick();
  assert.equal(reads, before + 1, 'Ledger refreshed after restore/reset/undo'); assert.equal(nullReads, 2, 'A null copy is refreshed too');
  assert.deepEqual(months, ['2026-12', '2026-12'], 'Unread month 2026-11 is not read');
  // Tab switches: re-read only after the database changed; same data never redraws screens.
  let tabReads = 0; let value = { total: 100 };
  const tab = createSharedResource(async () => { tabReads++; return { ...value }; }, 'x');
  await tab.preload();
  let notices = 0; const unsubscribe = tab.subscribe(() => notices++);
  await tab.refreshIfStale(); await tab.refreshIfStale();
  assert.equal(tabReads, 1, 'No re-read on a plain tab switch');
  assert.equal(notices, 0, 'A plain tab switch redraws nothing');
  bumpDataVersion(); await tab.refreshIfStale();
  assert.equal(tabReads, 2, 'A save makes the next look re-read');
  assert.equal(notices, 0, 'Re-reading identical data redraws nothing (no loading flash either)');
  value = { total: 90 }; bumpDataVersion(); await tab.refreshIfStale();
  assert.deepEqual(tab.get().data, { total: 90 }); assert.equal(notices, 1, 'Changed data redraws once');
  await tab.refreshIfStale(); assert.equal(tabReads, 3, 'Fresh again after that read');
  // A save that lands while a read runs leaves the copy stale, so the next look re-reads.
  let hold, raceReads = 0; const racing = createSharedResource(() => { raceReads++; return new Promise(resolve => { hold = resolve; }); }, 'x');
  const during = racing.refresh(); bumpDataVersion(); hold(1); await during;
  const again = racing.refreshIfStale(); hold(2); await again;
  assert.equal(raceReads, 2, 'A save during a read makes the next look re-read');
  assert.equal(racing.get().data, 2); unsubscribe();
  // A failed read is retried on the next look even without a save.
  let flaky = true; const retry = createSharedResource(async () => { if (flaky) throw new Error('busy'); return 'ok'; }, 'x');
  await retry.refresh(); flaky = false; await retry.refreshIfStale();
  assert.equal(retry.get().data, 'ok', 'A failed read retries on the next focus');

  // A first read tells screens once (data and 'loading finished' together), success or failure.
  let firstNotices = 0;
  const once = createSharedResource(async () => ({ ok: true }), 'fallback');
  once.subscribe(() => firstNotices++);
  await once.preload();
  assert.equal(firstNotices, 1, 'A first successful read redraws once'); assert.equal(once.get().loading, false); assert.deepEqual(once.get().data, { ok: true });
  firstNotices = 0;
  const broken = createSharedResource(async () => { throw new Error('Disk busy'); }, 'fallback');
  broken.subscribe(() => firstNotices++);
  await broken.preload();
  assert.equal(firstNotices, 1, 'A first failed read redraws once'); assert.equal(broken.get().loading, false); assert.equal(broken.get().error, 'Disk busy');

  // Which reads count as changed: any value, added or removed field, order or length.
  let answer; const compared = createSharedResource(async () => answer, 'x');
  const changed = async (from, to) => { answer = from; await compared.refresh(); const shown = compared.get().data; answer = to; await compared.refresh(); return compared.get().data !== shown; };
  const row = { id: 'a', amount: 1, note: undefined };
  assert.equal(await changed([{ rows: [row] }], [{ rows: [{ id: 'a', amount: 1 }] }]), false, 'A missing field and an undefined one are the same');
  for (const [from, to] of [[[row], [{ ...row, amount: 2 }]], [[row], [row, row]], [[row, row], [row]], [{ a: 1 }, { a: 1, b: null }], [{ a: 1, b: null }, { a: 1 }], [[1, 2], [2, 1]], [null, []], [[], {}], [0, null], [{ a: '1' }, { a: 1 }]]) assert.equal(await changed(from, to), true, JSON.stringify([from, to]));
  console.log('Shared data checks passed: preload once, quiet refresh keeps the copy, failed refresh keeps it with an error, newest read wins, per-month copies, refresh-all after big changes, re-read only after real database changes, no redraw for unchanged data.');
})().catch(error => { console.error(error); process.exitCode = 1; });
