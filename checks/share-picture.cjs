// The shared picture: one at a time, private, and never left behind.
const assert = require('node:assert/strict');
const { createLoader } = require('./load-typescript.cjs');
const files = new Map(), timers = []; let folder = false, shared = [], fail = '', gate, captures = [], platform = 'android';
globalThis.setTimeout = (run, ms) => timers.push({ run, ms }); globalThis.clearTimeout = id => { if (id) timers[id - 1] = null; };
class Directory { constructor(...parts) { this.uri = parts.map(part => part.uri ?? part).join('/'); } get exists() { return folder; } create() { folder = true; } delete() { folder = false; files.clear(); } }
class File { constructor(parent, name) { this.uri = `${parent.uri}/${name}`; } create() { assert(folder); files.set(this.uri, ''); } async write(content, options) { if (fail === 'write') throw new Error('disk full'); files.set(this.uri, [content, options]); } }
const { sharePicture, clearSharedPictures } = createLoader({
  'expo-file-system': { Directory, File, Paths: { cache: { uri: 'file:///cache' } } },
  'expo-sharing': { isAvailableAsync: async () => fail !== 'unavailable', shareAsync: async (uri, options) => { shared.push([uri, options, files.get(uri)]); if (gate) await gate; if (fail === 'share') throw new Error('no app'); } },
  'react-native': { Platform: { get OS() { return platform; } } },
  'react-native-view-shot': { captureRef: async (view, options) => { captures.push(view); if (fail === 'module') throw new Error('react-native-view-shot: NativeModules.RNViewShot is undefined.'); if (fail === 'capture') throw new Error('E_UNABLE_TO_SNAPSHOT'); assert.equal(options.result, 'base64', 'The module itself writes no file'); return 'PICTURE'; } },
})('src/services/share-picture.ts');
const ref = { current: 'receipt' };

(async () => {
  let open; gate = new Promise(resolve => { open = resolve; });
  const first = sharePicture(ref, 'Bulsa-November-2026');
  assert.equal(await sharePicture(ref, 'x'), false, 'A second tap is ignored');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(captures.length, 1); assert.equal(captures[0], ref, 'The view on screen, not a copy');
  assert.deepEqual(shared[0], ['file:///cache/shared-pictures/Bulsa-November-2026.png', { mimeType: 'image/png', dialogTitle: 'Share Picture', UTI: 'public.png' }, ['PICTURE', { encoding: 'base64' }]]);
  clearSharedPictures(); assert.equal(files.size, 1, 'Never deleted while the share sheet is open');
  open(); gate = undefined; assert.equal(await first, true);
  // Android does not tell a finished share from a cancelled one: both keep the file one minute.
  assert.equal(files.size, 1); assert.equal(timers.at(-1).ms, 60000); timers.at(-1).run(); assert.equal(files.size, 0); assert.equal(folder, false);
  // A second share replaces the first file, and its time starts again.
  await sharePicture(ref, 'a'); const old = timers.length; await sharePicture(ref, 'b'); assert.deepEqual([...files.keys()], ['file:///cache/shared-pictures/b.png']); assert.equal(timers[old - 1], null); timers.at(-1).run(); assert.equal(files.size, 0);
  // Every way it can fail: a plain message, no file, and the next tap works.
  for (const [how, message] of [['unavailable', /not available here/], ['module', /not available here/], ['capture', /Nothing left your phone/], ['write', /Nothing left your phone/], ['share', /Nothing left your phone/]]) {
    fail = how; await assert.rejects(sharePicture(ref, 'c'), message); assert.equal(files.size, 0, how); assert.equal(folder, false);
    fail = ''; assert.equal(await sharePicture(ref, 'c'), true); timers.at(-1).run();
  }
  platform = 'web'; await assert.rejects(sharePicture(ref, 'c'), /not available here/); platform = 'android';
  // Bulsa was closed within the minute: the next start deletes it.
  folder = true; files.set('left', 'x'); clearSharedPictures(); assert.equal(files.size, 0);
  console.log('Share picture checks passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
