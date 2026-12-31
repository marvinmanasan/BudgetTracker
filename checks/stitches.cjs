// The sewn bar and the marks of the thread.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const jsx = { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }), Fragment: 'Fragment' };
let states = [], at = 0, paleTiles = false;
const effects = [], sets = [];
const mocks = {
  react: { memo: part => part, useRef: current => ({ current }), useEffect: run => effects.push(run), useState: first => { const own = at++; states[own] ??= first; return [states[own], next => { states[own] = next; }]; } },
  '../hooks/use-fit': require('./load-typescript.cjs').fitParts(() => ({ width: 411, fontScale: 1 })), 'react/jsx-runtime': jsx, 'react-native': { Text: 'Text', View: 'View', StyleSheet: { create: s => s }, useWindowDimensions: () => ({ fontScale: 1 }) },
  'react-native-reanimated': { default: { View: 'AnimatedView' }, useAnimatedStyle: f => f(), useSharedValue: value => ({ get: () => value, set: next => sets.push(next) }), withDelay: (_, next) => next, withTiming: to => `to ${to}` },
  'react-native-svg': { default: 'Svg', Circle: 'Circle', G: 'G', Line: 'Line', Path: 'Path', Rect: 'Rect' },
  '../hooks/use-bulsa-theme': { useBulsaLook: () => ({ colors: { text: '#111111', muted: '#666666', paleTiles } }) },
  '../constants/motion': { Motion: { sew: {}, sewWait: 0 } },
};
const module_ = { exports: {} };
vm.runInThisContext(`(function(require,module,exports){${ts.transpileModule(fs.readFileSync('src/components/stitches.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText}})`)(name => mocks[name] ? { __esModule: true, ...mocks[name] } : name === '../lib/responsive' ? require('./load-typescript.cjs').createLoader()('src/lib/responsive.ts') : require(name), module_, module_.exports);
const { plainShare, sewnStitches, SewnBar, SewIn, WeekThread, MonthMark } = module_.exports;
const nodes = tree => Array.isArray(tree) ? tree.flatMap(nodes) : tree && typeof tree === 'object' ? [tree, ...nodes(tree.props?.children)] : [];

for (const [value, whole, sewn] of [[0, 100, 0], [-5, 100, 0], [1, 1000000, 1], [87, 100, 13], [99, 100, 14], [99999999, 100000000, 14], [100, 100, 15], [112, 100, 15], [0, 0, 0], [1, 0, 15], [50, 100, 8]]) assert.equal(sewnStitches(value, whole), sewn, `${value} of ${whole}`);
for (let value = 1; value < 1000; value++) assert(sewnStitches(value, 1000) >= sewnStitches(value - 1, 1000));

const bar = props => { at = 0; return SewnBar({ whole: 100, color: 'fill', trackColor: 'track', overColor: 'warning', label: 'Monthly limit', ...props }); };
const colors = tree => tree.props.children.map(stitch => stitch.props.style[1].backgroundColor);
let tree = bar({ value: 87 });
assert.equal(tree.props.accessibilityRole, 'progressbar'); assert.equal(tree.props.accessibilityLabel, 'Monthly limit');
assert.deepEqual(tree.props.accessibilityValue, { min: 0, max: 100, now: 87, text: '87%' });
assert.equal(colors(tree).filter(color => color === 'fill').length, 13);
assert.equal(nodes(tree).filter(node => node.type === SewIn).length, 0, 'Nothing is sewn in when the bar appears');
// One more stitch while it is on screen: only that one moves, over its empty place.
tree = bar({ value: 93 }); assert.equal(nodes(tree).filter(node => node.type === SewIn).length, 1); assert.equal(colors(tree)[13], 'track');
tree = bar({ value: 87 }); assert.equal(nodes(tree).filter(node => node.type === SewIn).length, 0, 'Undo takes the stitch out at once');
states = []; tree = bar({ value: 99.9 }); assert.equal(tree.props.accessibilityValue.now, 99); assert.equal(colors(tree)[14], 'track');
states = []; tree = bar({ value: 112 }); assert(colors(tree).every(color => color === 'warning')); assert.deepEqual(tree.props.accessibilityValue, { min: 0, max: 100, now: 100, text: '112%, over' });
states = []; assert.equal(bar({ value: 0.2 }).props.accessibilityValue.text, 'Less than 1%');
states = []; assert(colors(bar({ value: 0, whole: 0 })).every(color => color === 'track'));

// Capiz: one smooth bar with the same label and values. A little shows at once, and full only at 100%.
paleTiles = true; states = []; tree = bar({ value: 112 });
assert.deepEqual([tree.props.accessibilityRole, tree.props.accessibilityLabel, tree.props.accessibilityValue.text], ['progressbar', 'Monthly limit', '112%, over']);
{ const plain = tree.props.children; assert.deepEqual([plain.props.share, plain.props.color, plain.props.trackColor], [1, 'warning', 'track']); }
assert.deepEqual([[0, 100], [-5, 100], [1, 100000], [52, 100], [99.9, 100], [100, 100], [0, 0], [1, 0]].map(([value, whole]) => plainShare(value, whole)), [0, 0, 0.04, 0.52, 0.98, 1, 0, 1]);
paleTiles = false;

// One stitch: still when it was sewn before, sewn in once, taken out at once.
const sewIn = props => { effects.length = 0; sets.length = 0; const node = SewIn({ children: null, ...props }); effects.forEach(run => run()); return node; };
const scaleOf = node => node.props.style.at(-1).transform[0].scaleX;
assert.equal(scaleOf(sewIn({ sewn: true })), 1); assert.equal(scaleOf(sewIn({ sewn: false })), 0); assert.deepEqual(sets, [0]);
assert.equal(scaleOf(sewIn({ sewn: true, fresh: true })), 0); assert.deepEqual(sets, ['to 1']);

// Seven days.
const look = { thread: 'thread', star: 'star', muted: 'muted', text: 'text' };
const names = ['Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Today'], marks = ['star', 'sewn', 'sewn', 'loose', 'sewn', 'sewn', 'open'];
const week = (list, labels = names, width = 342) => { at = 0; return WeekThread({ days: labels.map((label, i) => ({ label, mark: list[i] })), look, width, accessibilityLabel: 'Last 7 days' }); };
states = []; tree = week(marks);
const days = () => nodes(tree).filter(node => node.props?.scale !== undefined);
assert.deepEqual(days().map(node => node.props.x), [39, 83, 127, 171, 215, 259, 303]); assert.equal(nodes(tree).filter(node => node.type === SewIn).length, 0);
tree = week([...marks.slice(0, 6), 'sewn']); assert.equal(nodes(tree).filter(node => node.type === SewIn).length, 1); assert.equal(days()[6].props.mark, 'blank');
// After midnight the row moves on. Nothing was sewn just now.
tree = week([...marks.slice(1, 6), 'sewn', 'open'], ['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Today']); assert.equal(nodes(tree).filter(node => node.type === SewIn).length, 0);
states = []; tree = week(marks, names, 272); assert(days().every(node => node.props.scale < 1 && node.props.x - 17 * node.props.scale >= 0 && node.props.x + 17 * node.props.scale <= 272));

// Every mark has its own shape, not only its own color.
const shape = mark => nodes(MonthMark({ mark, colors: look })).map(node => node.props?.d ?? node.type).join('|');
assert.equal(new Set(['sewn', 'star', 'loose', 'open', 'blank'].map(shape)).size, 5);
console.log('Stitch checks passed: 15 stitches, full only at 100%, one moving stitch, all five day marks.');
