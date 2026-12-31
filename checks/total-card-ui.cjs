// Total Budget on a card: the same words as the pocket, a bar of the wallets, and nothing about shares while money is hidden.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const { createLoader } = require('./load-typescript.cjs');
const pictures = Object.fromEntries(['grain-leather', 'grain-denim', 'fabric-canvas', 'fabric-banig', 'capiz-glow-light', 'capiz-glow-dark'].map(name => [`../../assets/images/${name}.png`, name]));
const load = createLoader(pictures), fabrics = load('src/constants/fabrics.ts'), { THEME_COLORS } = load('src/constants/bulsa.ts');

const jsx = (type, props) => ({ type, props });
let hidden = false, preferences = {}, wallets = [], toggles = 0, states = [], at = 0, width = 390, fontScale = 1;
const named = names => new Proxy({ __esModule: true }, { get: (own, name) => own[name] ?? (names[name] ?? String(name)) });
const mocks = {
  react: { memo: part => part, useEffect() {}, useImperativeHandle() {}, useRef: value => ({ current: value }), useMemo: make => make(), useState: first => { const own = at++; states[own] ??= first; return [states[own], next => { states[own] = next; }]; } },
  'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: ({ children }) => children }, 'react-native': { Pressable: 'Pressable', Text: 'Text', View: 'View', StyleSheet: { create: s => s, absoluteFill: {} } },
  'react-native-reanimated': { default: { View: 'View' }, Extrapolation: {}, interpolate: () => 0, useAnimatedStyle: f => f(), useSharedValue: value => ({ get: () => value, set() {} }), withTiming: v => v, withDelay: (_, v) => v },
  'react-native-svg': named({ default: 'Svg' }), 'expo-router': { useIsFocused: () => true },
  '../constants/motion': { Motion: { bill: {} } }, '../constants/fabrics': fabrics, '../lib/wallet-shares': load('src/lib/wallet-shares.ts'), '../lib/overview': { findPaper: () => ({ title: 'A fact.' }) },
  '../hooks/money-moved': { useMoneyMoved: () => ({ waiting: null, playing: null }) }, '../hooks/money-privacy': { useMoneyHidden: () => hidden, toggleMoneyHidden: () => { toggles++; } },
  '../hooks/use-bulsa-theme': { useBulsaTheme: () => ({ dark: false, preferences }) }, '../hooks/use-ledger': { useLedger: () => ({ balances: wallets && { wallets } }) },
  '../lib/money': load('src/lib/money.ts'),
  '../hooks/use-responsive': { useResponsive: () => ({ width, fontScale, contentWidth: load('src/lib/responsive.ts').contentWidth(width) }) },
  '../hooks/use-current-date': { useCurrentDate: () => '2026-12-31' }, '../hooks/use-quick-add': { useQuickAddFind: () => ({ date: '2026-12-31', fact: {}, open: true }), toggleQuickAddFind() {} },
  '../services/feedback': { interactionSound() {} }, './money-text': { MoneyText: 'Money' }, './overview-parts': { useAmountFont: () => ({}) },
  ...Object.fromEntries(Object.entries(pictures).map(([file, name]) => [file, name])),
};
function component(file) {
  const own = { exports: {} };
  vm.runInThisContext(`(function(require,module,exports){${ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText}})`, { filename: file })(name => { assert(name in mocks, `${file} asks for ${name}`); const mock = mocks[name]; return typeof mock !== 'object' || mock.__esModule ? mock : { __esModule: true, ...mock }; }, own, own.exports);
  return own.exports;
}
for (const name of ['bills', 'capiz-art', 'pocket']) mocks[`./${name}`] = component(`src/components/${name}.tsx`);
const { BAR_COLORS } = mocks['./wallet-bar'] = component('src/components/wallet-bar.tsx');
const { cardSeam, CARD_HEIGHT, CardFace } = mocks['./total-card'] = component('src/components/total-card.tsx');
const { TotalHero, OverviewPocket, useTotalLook: totalLook } = component('src/components/overview-pocket.tsx');

const nodes = tree => Array.isArray(tree) ? tree.flatMap(nodes) : tree && typeof tree === 'object' ? [tree, ...nodes(typeof tree.type === 'function' ? tree.type(tree.props) : tree.props?.children)] : [];
const styleOf = node => Object.assign({}, ...[node.props.style].flat(9).filter(Boolean));
const words = all => all.filter(node => node.type === 'Text').map(node => [node.props.children].flat(9).join('')).join('|');
const draw = (props = {}, type = TotalHero) => { at = 0; states = []; return nodes({ type, props: { totalCentavos: 2486000, caption: 'Across your included wallets', ...props } }); };
const bar = all => all.find(node => node.props?.accessibilityRole === 'image' || node.props?.accessibilityRole === 'text');
const usual = [['wallet-cash', 'Cash', 342000], ['s', 'Savings', 1864000], ['e', 'E-wallet', 280000]].map(([id, name, balanceCentavos]) => ({ id, name, balanceCentavos, included: true, hidden: false, configured: true }));
const contentHeight = all => Math.max(...all.filter(node => node.type === 'View' && node.props.style && !Array.isArray(styleOf(node).minHeight)).map(node => styleOf(node).minHeight ?? 0));

for (const themeStyle of ['stitched', 'denim', 'capiz']) {
  wallets = usual;
  // Nothing chosen, or the pocket: bills, and no wallet bar.
  for (const totalStyle of [undefined, 'pocket']) { preferences = { themeStyle, totalStyle }; const all = draw({ children: 'Adjust', beside: 'Info' }); assert(!bar(all)); assert.equal(all.filter(node => node.type === 'Rect' && node.props.rx === 6).length, 3); assert(all.some(node => node.type === 'Money')); }

  preferences = { themeStyle, totalStyle: 'card' };
  const child = jsx('Adjust', {}), info = jsx('Info', {});
  let all = draw({ children: child, beside: info });
  assert.equal(all.filter(node => node.type === 'Rect' && node.props.rx === 6).length, 0, 'No bills on the card'); assert(all.includes(child) && all.includes(info), 'Adjust and the info mark are on the card too');
  const money = all.find(node => node.type === 'Money').props; assert.equal(money.centavos, 2486000); assert.equal(money.hidden, false); assert(money.moved, 'It counts a saved amount like the pocket');
  assert.equal(words(all), 'Total Budget|Cash|Savings|E-wallet|Across your included wallets'); assert.equal(bar(all).props.accessibilityLabel, 'Cash 14 percent, Savings 75 percent, E-wallet 11 percent');
  const pieces = all.filter(node => node.type === 'View' && styleOf(node).flexGrow); assert.deepEqual(pieces.map(node => styleOf(node).flexGrow), [14, 75, 11]); assert.deepEqual(pieces.map(node => styleOf(node).backgroundColor), Object.values(BAR_COLORS[themeStyle]));
  assert.equal(contentHeight(all), CARD_HEIGHT.bar);
  const eye = all.find(node => node.props?.accessibilityLabel === 'Hide amounts'); toggles = 0; eye.props.onPress(); assert.equal(toggles, 1); assert.equal(all.find(node => node.type === 'Pressable').props.accessible, false);

  // Hidden: one plain bar. No share is drawn or said.
  hidden = true; all = draw(); hidden = false;
  assert.equal(all.find(node => node.type === 'Money').props.hidden, true); assert.equal(all.filter(node => node.type === 'View' && styleOf(node).flexGrow).length, 0);
  assert.equal(bar(all).props.accessibilityLabel, 'Cash, Savings, E-wallet'); assert(!/percent|\b(14|75|11)\b/.test(all.map(node => node.props?.accessibilityLabel ?? '').join(' ')));

  // Nothing above zero, or records that are not read yet: no bar, and a lower card.
  for (const none of [[], usual.map(wallet => ({ ...wallet, balanceCentavos: -100 })), null]) { wallets = none; all = draw(); assert(!bar(all)); assert.equal(contentHeight(all), CARD_HEIGHT.plain); assert.equal(CARD_HEIGHT.bar - CARD_HEIGHT.plain, 64); }
  // The note paper is for the pocket only.
  wallets = usual; assert(!draw({}, OverviewPocket).some(node => node.props?.accessibilityState?.expanded !== undefined));
  preferences = { themeStyle }; assert(draw({}, OverviewPocket).some(node => node.props?.accessibilityState?.expanded === true));
}

// The chosen fabric covers the card. The face knows nothing about money.
const light = hex => { const [r, g, b] = hex.slice(1).match(/../g).map(v => parseInt(v, 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return r * 0.2126 + g * 0.7152 + b * 0.0722; };
const contrast = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
const mix = (over, under, share) => '#' + [1, 3, 5].map(i => Math.round(parseInt(over.slice(i, i + 2), 16) * share + parseInt(under.slice(i, i + 2), 16) * (1 - share)).toString(16).padStart(2, '0')).join('');
for (const themeStyle of ['stitched', 'denim', 'capiz']) for (const fabric of ['theme', 'canvas', 'black-denim', 'banig']) {
  preferences = { themeStyle, totalStyle: 'card', pocketFabrics: { [themeStyle]: fabric } };
  const look = totalLook(), all = draw(), face = all.find(node => node.type === CardFace).props; assert.equal(look, fabrics.pocketLook(fabric, themeStyle, false, true)); assert.deepEqual(Object.keys(face).sort(), ['height', 'look', 'width']); assert.equal(face.look, look);
  assert.equal(all.filter(node => node.props?.strokeDasharray).length, fabric === 'theme' && themeStyle === 'capiz' ? 0 : themeStyle === 'denim' ? 6 : 3);
  // The pieces differ from what lies behind them: the face, or the dark groove on the two lighter fabrics.
  const behind = fabric === 'canvas' || fabric === 'banig' ? mix('#000000', look.face, 0.5) : look.face;
  for (const color of Object.values(BAR_COLORS[themeStyle])) assert(contrast(color, behind) >= 3, `${color} on ${fabric}, ${themeStyle}: ${contrast(color, behind).toFixed(2)}`);
}
assert.equal(fabrics.pocketLook('theme', 'capiz', false, true).face, THEME_COLORS.capiz.light.summary); assert.notEqual(fabrics.pocketLook('theme', 'capiz', false).face, THEME_COLORS.capiz.light.summary);

// The words on the shell of the Capiz card: the label up to the eye, and the names of the wallets on the whole line.
{
  const { SHELL, PEARL, CARD_COVER, CARD_REACH } = mocks['./capiz-art'], look = fabrics.pocketLook('theme', 'capiz', false, true);
  const lightest = (x, y) => { const far = Math.hypot((350 - x) / 350, y / 224), shine = SHELL.card.light * Math.max(0, 1 - y / 224 / SHELL.card.down); return PEARL.map(pearl => mix('#FFFFFF', mix(look.face, mix(pearl, look.face, SHELL.card.panes[2]), Math.min(1, far / CARD_REACH) * CARD_COVER), shine)); };
  for (const [name, color, x, y] of [['Total Budget', look.muted, 200, 28], ['wallet names', look.muted, 322, 92], ['amount', look.text, 322, 122], ['caption', look.muted, 322, 176]]) { const value = Math.min(...lightest(x, y).map(spot => contrast(color, spot))); assert(value >= 4.5, `${name}: ${value.toFixed(2)}`); }
}

// One seam all around, inside the card at every size.
assert.equal(cardSeam(350, 224, 10).path, 'M175 10 H322 A18 18 0 0 1 340 28 V196 A18 18 0 0 1 322 214 H28 A18 18 0 0 1 10 196 V28 A18 18 0 0 1 28 10 Z');
assert(Math.abs(cardSeam(350, 224, 10).length - (2 * 294 + 2 * 168 + 2 * Math.PI * 18)) < 1e-9);
console.log('Total card checks passed: same words as the pocket, shares, nothing said while hidden, every fabric and no wallets.');
