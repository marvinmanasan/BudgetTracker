// The floating tab bar: one row or two, the room pages keep for it, and the messages above it.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const load = require('./load-typescript.cjs').createLoader();
const raised = load('src/constants/raised.ts'), { THEME_COLORS } = load('src/constants/bulsa.ts'), responsive = load('src/lib/responsive.ts');
const jsx = (type, props, key) => ({ type, props: props ?? {}, key });
let C = THEME_COLORS.capiz.light, width = 390, fontScale = 1, keyboard = false, path = '/', inset = 24, inTabs = true;
const react = {
  createContext: value => ({ value }), useContext: () => inTabs, memo: part => part, useEffect() {}, useState: value => [typeof value === 'function' ? value() : value, () => {}],
  useSyncExternalStore: (_, read) => read(),
};
const animated = { useSharedValue: value => ({ get: () => value, set() {} }), useAnimatedStyle: make => make(), withTiming: value => value };
const mocks = {
  react, 'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' },
  'react-native': { Image: 'Image', Platform: { OS: 'android' }, Pressable: 'Pressable', ScrollView: 'Scroll', KeyboardAvoidingView: 'Keyboard', Text: 'Text', View: 'View', Keyboard: { isVisible: () => keyboard, addListener: () => ({ remove() {} }) }, StyleSheet: { create: styles => styles, absoluteFill: { position: 'absolute' } }, useWindowDimensions: () => ({ width, height: 844, fontScale }) },
  'react-native-reanimated': { __esModule: true, default: { View: 'Moving' }, ...animated }, 'react-native-safe-area-context': { SafeAreaView: 'Safe', useSafeAreaInsets: () => ({ bottom: inset }) },
  'expo-router': { Tabs: Object.assign(() => null, { Screen: 'Tab' }), usePathname: () => path },
  'constants/raised': raised, 'constants/motion': { Motion: { press: { scale: 0.96, opacity: 0.75 } } }, 'lib/responsive': responsive,
  'hooks/use-bulsa-theme': { useBulsaLook: () => ({ colors: C }), useBulsaStyles: make => make(C), useBulsaTheme: () => ({ dark: false, preferences: { themeStyle: 'capiz' } }) },
  'hooks/use-fit': require('./load-typescript.cjs').fitParts(() => ({ width, fontScale })),
  'hooks/use-responsive': { useResponsive: () => ({ width, fontScale, screenPadding: responsive.screenPadding(width) }) },
  'hooks/money-privacy': { useMoneyHidden: () => false }, 'services/feedback': { feedback() {}, withInteractionSound: run => run },
  'components/bulsa-symbol': { BulsaSymbol: 'Symbol' }, 'components/bulsa-ui': { Icons: {} }, 'components/motion-views': { MessageMotion: 'Moving' },
};
function part(file) {
  const made = { exports: {} }, folder = file.split('/')[0];
  const code = ts.transpileModule(fs.readFileSync(`src/${file}`, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInThisContext(`(function(require,module,exports){${code}\n})`, { filename: file })(name => {
    if (/\.png$/.test(name)) return name;
    const key = name.replace(/^@\//, '').replace(/^\.\.\//, '').replace(/^\.\//, folder + '/');
    assert(key in mocks, key); return mocks[key];
  }, made, made.exports);
  return made.exports;
}
const bar = mocks['hooks/use-tab-bar-space'] = part('hooks/use-tab-bar-space.ts');
const nodes = tree => Array.isArray(tree) ? tree.flatMap(nodes) : tree && typeof tree === 'object' ? [tree, ...nodes(tree.props?.children)] : [];
const styleOf = node => Object.assign({}, ...[typeof node.props.style === 'function' ? node.props.style({ pressed: false }) : node.props.style].flat(9).filter(Boolean));

const { default: BulsaTabs } = part('components/bulsa-tabs.tsx');
const names = ['Overview', 'Wallets', 'Budgets', 'Activity'], went = [];
const draw = () => {
  const element = BulsaTabs().props.tabBar({
    state: { index: 3, routes: names.map(name => ({ key: name, name })) }, descriptors: Object.fromEntries(names.map(name => [name, { options: { title: name } }])),
    emitter: { emit: () => ({ defaultPrevented: false }) }, navigateToTab: key => went.push(key), insets: { left: 0, right: 0, bottom: inset },
  });
  return element.type(element.props);
};
const parts = tree => {
  const list = nodes(tree).find(node => node.props.accessibilityRole === 'tablist'), cells = list.props.children;
  return { list: styleOf(list), cells, tabs: cells.map(cell => cell.props.children.type(cell.props.children.props)), under: styleOf(nodes(tree).find(node => node.props.onLayout && node.type === 'View')).paddingBottom };
};
const height = ({ list, cells, tabs }) => { const across = Math.floor((width - 32 - 10 + 2) / (styleOf(cells[0]).width + 2)), rows = 4 / across; return 2 * list.padding + rows * styleOf(tabs[0]).minHeight + (rows - 1) * list.gap; };

// One row of four equal tabs from 320 dp on, as drawn.
for (width of [320, 360, 390, 411]) {
  const drawn = parts(draw()), sizes = drawn.cells.map(cell => styleOf(cell).width);
  assert.equal(new Set(sizes).size, 1); assert(sizes[0] * 4 + 6 <= width - 42, `${width} dp: four tabs fit`); assert(sizes[0] * 4 + 6 > width - 43, `${width} dp: they fill the bar`);
  assert.equal(height(drawn), 66); assert.equal(drawn.list.borderRadius, 33); assert.equal(drawn.list.boxShadow, raised.floatShadow(C)); assert.equal(drawn.list.backgroundColor, C.surface + 'F0');
}
// Large text: two rows, and every tab is still 48 high.
for (width of [320, 390]) { fontScale = 2; const drawn = parts(draw()); assert(styleOf(drawn.cells[0]).width * 2 + 2 <= width - 42); assert.equal(height(drawn), 108); assert.equal(drawn.list.borderRadius, 24); assert(styleOf(drawn.tabs[0]).minHeight >= 48); }
fontScale = 1; width = 900; assert(styleOf(parts(draw()).cells[0]).width * 4 + 16 <= 600, 'A wide window keeps a bar of 600'); width = 390;
// 18 above the phone's own bar, and less where that one is already high.
assert.deepEqual([0, 24, 48].map(value => { inset = value; return parts(draw()).under; }), [18, 42, 58]); inset = 24;
// Hidden rows cannot be touched below the top of the bar, and the fade above it lets touches through.
{ const place = draw(); assert.equal(place.props.pointerEvents, 'box-none'); const [fade, solid] = place.props.children; assert.equal(fade.props.pointerEvents, 'none'); assert.equal(solid.props.pointerEvents, undefined); }
// The chosen tab says so and does nothing; another one opens.
{ const { tabs } = parts(draw()); assert.deepEqual(tabs.map(tab => tab.props.accessibilityState.selected), [false, false, false, true]); tabs[3].props.onPress(); assert.deepEqual(went, []); tabs[1].props.onPress(); assert.deepEqual(went, ['Wallets']); }
keyboard = true; assert.equal(draw(), null, 'No bar while the keyboard is open'); keyboard = false;

// Pages keep the covered room and 16 of air. Screens outside the tabs keep none.
const { BulsaScreen } = part('components/bulsa-screen.tsx');
const page = props => nodes(BulsaScreen({ children: 'page', ...props }));
const pageEnd = props => styleOf({ props: { style: page(props).find(node => node.type === 'Scroll').props.contentContainerStyle } }).paddingBottom;
const footerEnd = () => { const footer = page({ footer: 'buttons' }).find(node => node.type?.name === 'PinnedFooter'); return styleOf(footer.type(footer.props).props.children).paddingBottom; };
const reported = scale => { fontScale = scale; const drawn = parts(draw()); fontScale = 1; const top = height(drawn) + drawn.under; nodes(draw()).find(node => node.type === 'View' && node.props.onLayout).props.onLayout({ nativeEvent: { layout: { height: top } } }); return top; };
for (const [scale, top] of [[1, 108], [2, 150]]) {
  assert.equal(reported(scale), top); inTabs = true;
  assert.equal(bar.useTabBarSpace(), top + 16); assert.equal(pageEnd(), top + 16); assert.equal(footerEnd(), top + 16); assert.equal(pageEnd({ footer: 'buttons' }), 32);
  keyboard = true; assert.equal(footerEnd(), 16, 'The buttons lie on the keyboard'); keyboard = false;
  inTabs = false; assert.equal(bar.useTabBarSpace(), 0); assert.equal(pageEnd(), 32); assert.equal(footerEnd(), 16);
}

// Messages sit 12 above the bar on a tab. On another screen they stay above its pinned buttons.
const { SavedToastHost } = part('components/saved-toast.tsx');
const bottom = () => styleOf(SavedToastHost()).bottom;
bar.setTabBarTop(0); path = '/'; assert.equal(bottom(), 120, 'Before the bar is measured');
bar.setTabBarTop(108); for (path of ['/', '/wallets', '/budgets', '/activity', '/entry']) assert.equal(bottom(), 120); assert.equal(bar.useAboveTabBar(), 120);
bar.setTabBarTop(100); path = '/wallets'; assert.equal(bottom(), 112); path = '/entry'; assert.equal(bottom(), 120);
bar.setTabBarTop(150); path = '/activity'; assert.equal(bottom(), 162); path = '/backup'; assert.equal(bottom(), 162);
console.log('Tab bar checks passed: one row from 320 dp, two with large text, room under every page, touches, keyboard and messages above it.');
