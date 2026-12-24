// App Lock screen: records are covered as soon as Bulsa leaves the front, so none show on return.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const { createLoader } = require('./load-typescript.cjs');
const jsx = (type, props) => ({ type, props });
let slots = [], cursor = 0, listener = null, hidden = [], exits = 0, now = 1_000, appLock = true;
const effect = (run, deps) => {
  const slot = slots[cursor++] ??= {};
  if (slot.deps && deps.every((dep, index) => Object.is(dep, slot.deps[index]))) return;
  slot.stop?.(); slot.deps = deps; slot.stop = run();
};
const mocks = {
  react: {
    useState(value) { const at = cursor++; slots[at] ??= { value: typeof value === 'function' ? value() : value }; return [slots[at].value, next => { slots[at].value = next; }]; },
    useRef(value) { return slots[cursor++] ??= { current: value }; },
    useCallback: fn => { cursor++; return fn; }, useEffect: effect,
  },
  'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' },
  'react-native': {
    AppState: { addEventListener: (_, fn) => { listener = fn; return { remove() { listener = null; } }; } },
    BackHandler: { exitApp: () => { exits++; } }, Modal: 'Modal', StyleSheet: { absoluteFill: { position: 'absolute' } }, Text: 'Text', View: 'View',
  },
  'react-native-safe-area-context': { SafeAreaView: 'SafeAreaView' }, 'expo-splash-screen': {},
  '../hooks/use-bulsa-theme': { useBulsaTheme: () => ({ colors: { background: '#fff' }, preferences: { appLock } }) },
  '../lib/app-lock': createLoader()('src/lib/app-lock.ts'),
  '../services/app-lock': { hideFromRecents: async value => { hidden.push(value); }, unlock: async () => true },
  './bulsa-button': {}, './bulsa-form': {}, './bulsa-ui': {},
};
const mod = { exports: {} };
const code = ts.transpileModule(fs.readFileSync('src/components/app-lock.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
vm.runInThisContext('(function(require,module,exports){' + code + '})')(name => { assert(name in mocks, name); return mocks[name]; }, mod, mod.exports);
const realNow = Date.now; Date.now = () => now;
const render = () => { cursor = 0; const tree = mod.exports.AppLock({ children: 'records' }); return tree; };
const nodes = tree => Array.isArray(tree) ? tree.flatMap(nodes) : tree && typeof tree === 'object' ? [tree, ...nodes(tree.props?.children)] : [];
const modal = tree => nodes(tree).find(node => node.type === 'Modal');
const lockScreen = tree => nodes(tree).find(node => node.type?.name === 'LockScreen');

let tree = render();
assert.deepEqual(hidden, [true], 'The recent-apps preview is hidden while App Lock is on');
assert(lockScreen(tree) && !nodes(tree).includes('records') && tree.type.name === 'LockScreen', 'A fresh start draws no records');
tree.props.onUnlock(); tree = render();
assert(!modal(tree) && !lockScreen(tree), 'Unlocked: nothing covers the records');

// Leaving covers the records at once, before the time away is known.
listener('background'); tree = render();
assert(modal(tree) && !lockScreen(tree), 'Covered while away');
assert(nodes(tree).some(node => node.type === 'View' && node.props.style?.[0]?.position === 'absolute'), 'A plain view covers the first frame');
modal(tree).props.onRequestClose(); assert.equal(exits, 0);
now += 5_000; listener('active'); tree = render();
assert(!modal(tree), 'A short trip opens without asking');

// After 30 seconds the cover turns into the lock, with no gap between them.
listener('background'); tree = render(); now += 35_000; listener('active'); tree = render();
assert(modal(tree) && lockScreen(tree)); modal(tree).props.onRequestClose(); assert.equal(exits, 1, 'Back on the lock leaves Bulsa');
// The phone's PIN screen also sends Bulsa to the back. The lock stays until the check passes.
listener('background'); tree = render(); assert(lockScreen(tree)); now += 2_000; listener('active'); tree = render(); assert(lockScreen(tree));
lockScreen(tree).props.onUnlock(); tree = render(); assert(!modal(tree));

// Off: no cover, no listener, preview shown again.
appLock = false; tree = render(); assert.equal(listener, null); assert.equal(hidden.at(-1), false); assert(!modal(tree));
Date.now = realNow;
console.log('App Lock screen checks passed: cover on leaving, short trips, lock after 30 seconds, PIN screen and off.');
