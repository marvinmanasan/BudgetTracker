// The month's receipt, the patches and the fabrics: what they show, and what must not break their motion.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const load = require('./load-typescript.cjs').createLoader({ '../../assets/images/grain-leather.png': 1, '../../assets/images/grain-denim.png': 1, '../../assets/images/fabric-canvas.png': 1, '../../assets/images/fabric-banig.png': 1 });
const jsx = (type, props, key) => ({ type, props, key });
const nodes = t => Array.isArray(t) ? t.flatMap(nodes) : t && typeof t === 'object' ? [t, ...nodes(t.props?.children)] : [];
const words = t => nodes(t).flatMap(node => [].concat(node.props?.children ?? [])).filter(child => typeof child === 'string' || typeof child === 'number').join('|');
const any = new Proxy({}, { get: (_, name) => name === '__esModule' ? false : String(name) });
function component(file, mocks) {
  const module_ = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const known = { react: { memo: run => run, useState: value => [value, () => {}], useCallback: run => run, useMemo: run => run(), useEffect() {}, useRef: current => ({ current }) }, 'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' }, 'react-native': { ...Object.fromEntries(['Text', 'View', 'Pressable'].map(name => [name, name])), StyleSheet: { create: styles => styles, absoluteFill: {} }, useWindowDimensions: () => ({ fontScale: 1 }) }, ...mocks };
  vm.runInThisContext(`(function(require,module,exports){${code}})`)(name => known[name] ?? (/^\.\.\/(lib|constants|types)\//.test(name) ? load(name.replace('..', 'src') + '.ts') : any), module_, module_.exports);
  return module_.exports;
}

// The receipt: the drawing's lines, singular words, and no amount while hidden.
const { monthWrap, wrapLines } = load('src/lib/month-wrap.ts');
const spend = (date, pesos, category = 'Food', type = 'expense') => ({ id: date + category, type, amountCentavos: pesos * 100, category, date, walletId: 'w' });
const data = { wallets: [], transfers: [], changes: [], transactions: [spend('2026-11-01', 29500, 'Salary', 'income'), spend('2026-11-03', 3230), spend('2026-11-10', 890), spend('2026-11-05', 21840, 'Bills')] };
const wrap = more => monthWrap({ month: '2026-11', data, contributions: [{ goalId: 'g', amountCentavos: 350000, date: '2026-11-20' }], daysSewn: 27, starDays: 1, newPatches: ['₱10,000 saved', 'Parol'], ...more });
const receipt = component('src/components/wrap-receipt.tsx', { '../hooks/money-privacy': { HIDDEN_AMOUNT: '₱••••' }, './money-text': { amountFont: () => ({}), fitAmount: () => 1 } });
const shown = receipt.receiptText(wrapLines(wrap(), false)), hidden = receipt.receiptText(wrapLines(wrap(), true));
assert.deepEqual(shown, { kept: { big: '₱3,540' }, rows: [{ id: 'category', label: 'Most went to Bills', amount: '₱21,840' }, { id: 'week', label: 'Cheapest week, Nov 9 to 15', amount: '₱890' }, { id: 'savings', label: 'Put into savings', amount: '₱3,500' }], stats: [{ id: 'sewn', value: '27', label: 'days recorded' }, { id: 'stars', value: '1', label: 'day in budget' }, { id: 'patches', value: '2', label: 'new patches' }] });
assert.deepEqual(hidden.kept, { big: '12%' });
const drawn = receipt.WrapReceipt({ title: wrap().title, lines: wrapLines(wrap(), true), width: 342, style: 'stitched' });
assert(words(drawn).includes('November 2026'), 'The paper names its month, also in the shared picture');
assert(!/₱\d|\d,\d{3}/.test(JSON.stringify(drawn)), 'No amount anywhere in the hidden receipt, its labels or its props');
assert(/₱21,840/.test(words(receipt.WrapReceipt({ lines: wrapLines(wrap(), false), width: 342, style: 'stitched' }))));
const over = { ...data, transactions: [...data.transactions, spend('2026-11-06', 5000)] };
assert.deepEqual(receipt.receiptText(wrapLines(wrap({ data: over }), true)).kept, { over: 'You spent more than came in.' });
assert.deepEqual(receipt.receiptText(wrapLines(wrap({ data: { ...data, transactions: [] }, contributions: [], starDays: 0, newPatches: [] }), false)), { kept: null, rows: [], stats: [{ id: 'sewn', value: '27', label: 'days recorded' }] }, 'Lines without data are left out');

// Budgets: three places. Loose first, then the newest sewn, then the next season.
const { budgetPatches } = component('src/components/budget-patches.tsx', {});
const own = (patchId, sewnOn) => ({ patchId, earnedOn: '2026-12-01', sewnOn }), today = '2026-12-22';
assert.deepEqual(budgetPatches([own('streak-7', '2026-12-08'), own('saved-10000', null)], [], today), ['streak-7', 'saved-10000', 'parol'], 'As drawn');
assert.deepEqual(budgetPatches([own('streak-7', '2026-12-08')], [], today), ['streak-7', 'parol', 'saranggola']);
assert.deepEqual(budgetPatches([own('parol', null)], [], today), ['parol', 'saranggola', 'tag-ulan']);
const many = [own('streak-7', '2026-12-08'), own('saved-10000', '2026-12-14'), own('no-spend-3', '2026-12-16'), own('alkansya-full', '2026-12-12'), own('under-limit', null)];
assert.deepEqual(budgetPatches(many, [], today), ['saved-10000', 'under-limit', 'no-spend-3']);
assert.deepEqual(budgetPatches(many.map(patch => ({ ...patch, sewnOn: patch.sewnOn ?? today })), ['streak-7'], today), ['streak-7', 'under-limit', 'no-spend-3'], 'A patch sewn during this visit keeps its place');

// A patch being sewn stays the same elements, or its stitches would be there at once.
const { PatchCell } = component('src/components/patch-cell.tsx', { '../services/feedback': { interactionSound() {} } });
const { PATCHES } = load('src/lib/patches.ts');
const taps = [], cell = (state, more = {}) => PatchCell({ patch: PATCHES[0], state, moving: true, text: 'Dec 22', size: 88, look: {}, onSew: id => taps.push(['sew', id]), ...more });
const shape = tree => nodes(tree).map(node => [node.type, node.type === 'Pressable' ? node.props.accessibilityRole : '']).slice(0, 3);
assert.deepEqual(shape(cell('loose')), shape(cell('sewn')));
const press = tree => nodes(tree).find(node => node.type === 'Pressable').props;
press(cell('loose')).onPress(); assert.deepEqual(taps, [['sew', 'streak-7']]); assert.equal(press(cell('loose')).accessibilityLabel, '7-day streak, new patch. Sew it on');
assert.equal(press(cell('sewn')).disabled, true); assert.equal(cell('sewn').props.accessibilityLabel, '7-day streak patch, sewn on Dec 22');
const opened = []; press(cell('sewn', { onPress: id => opened.push(id) })).onPress(); press(cell('place', { onPress: id => opened.push(id) })).onPress(); assert.deepEqual(opened, ['streak-7', 'streak-7']); assert.equal(taps.length, 1, 'Only a loose patch is sewn');
assert.equal(press(cell('place', { onPress() {}, label: 'Sew 7 days in a row. 3 of 7 days in a row' })).accessibilityLabel, '7-day streak, not earned yet. Sew 7 days in a row. 3 of 7 days in a row');

// Fabrics: Leather and Blue denim follow the theme, each theme remembers its own, and Banig is as bright as white text allows.
const { pocketLook } = load('src/constants/fabrics.ts');
let theme; const { usePocketLook: currentLook } = component('src/hooks/use-pocket-look.ts', { './use-bulsa-theme': { useBulsaTheme: () => theme ,useBulsaLook:() => theme } });
theme = { dark: false, preferences: { themeStyle: 'denim', pocketFabrics: { stitched: 'banig' } } }; assert.equal(currentLook().name, 'Blue denim');
theme = { dark: false, preferences: { themeStyle: 'stitched', pocketFabrics: { stitched: 'banig' } } }; assert.equal(currentLook().name, 'Banig');
theme = { dark: true, preferences: { themeStyle: 'stitched' } }; assert.equal(currentLook(), pocketLook('theme', 'stitched', true));
const light = hex => { const [r, g, b] = hex.slice(1).match(/../g).map(v => parseInt(v, 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return r * 0.2126 + g * 0.7152 + b * 0.0722; };
const banig = 1.05 / (light(pocketLook('banig', 'stitched', false).face) + 0.05); assert(banig >= 4.5 && banig < 4.65, banig.toFixed(2));

// The versions Expo Go of this SDK has inside.
const bundled = require('expo/bundledNativeModules.json'), { dependencies } = require('../package.json');
for (const name of ['react-native-svg', 'react-native-view-shot']) assert.equal(dependencies[name], bundled[name], name);
console.log('Wrap and patches screen checks passed.');
