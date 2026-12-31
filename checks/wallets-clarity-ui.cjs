const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const { createLoader } = require('./load-typescript.cjs');
const load = createLoader(), palettes = load('src/constants/bulsa.ts');
let colors = palettes.LightColors, slots = [], cursor = 0, routes = [], focus, flagCalls = [], reloads = 0, saveBusy = false, saveError = '';
let backPress = null, navListeners = {}, params = {}, moneyHidden = false;
let ledger = { loading: false, error: '', balances: { totalCentavos: 120025, generalCentavos: 25, wallets: [
  { id: 'wallet-cash', name: 'Cash', included: true, configured: true, hidden: false, balanceCentavos: 100000 },
  { id: 'bank', name: 'A very long bank wallet name & family savings', included: false, configured: true, hidden: false, balanceCentavos: 55000 },
  { id: 'new', name: 'New Wallet', included: true, configured: false, hidden: false, balanceCentavos: 0 },
  { id: 'hidden', name: 'Hidden Wallet', included: true, configured: false, hidden: true, balanceCentavos: 20000 },
] } };
const jsx = { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) };
const mocks = {
 '../../services/feedback':{withInteractionSound:action=>action,interactionSound() {}},
  react: { memo: component => component, Fragment: 'Fragment', useCallback: fn => fn, useEffect: fn => { fn(); }, useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial; return [slots[i], next => { slots[i] = typeof next === 'function' ? next(slots[i]) : next; }]; }, useRef(initial) { const i = cursor++; return slots[i] ??= { current: initial }; } },
  'react/jsx-runtime': jsx,
  'react-native': { Pressable: 'Pressable', Text: 'Text', View: 'View', Switch: 'Switch', StyleSheet: { create: styles => styles },
    BackHandler: { addEventListener: (type, fn) => { assert.equal(type, 'hardwareBackPress'); backPress = fn; return { remove() { backPress = null; } }; } } },
  'expo-symbols': { SymbolView: 'Icon' }, '@/components/bulsa-symbol': { BulsaSymbol: 'Icon' },
  'expo-router': { useLocalSearchParams: () => params, useFocusEffect: fn => { focus = fn; },
    useNavigation: () => ({ addListener: (type, fn) => { navListeners[type] = fn; return () => { if (navListeners[type] === fn) delete navListeners[type]; }; } }) },
  '../../hooks/use-safe-router': { useSafeRouter: () => ({ push: route => routes.push(route) }) },
  '../../hooks/use-bulsa-theme': { useBulsaTheme: () => ({ colors, preferences: {} }),useBulsaLook:() => ({ colors, preferences: {} }), useBulsaStyles: factory => factory(colors) },
  '../../hooks/use-ledger': { useLedger: () => ({ ...ledger, async reload() { reloads++; } }), useSaveAction: () => ({ busy: saveBusy, error: saveError, run: async fn => { await fn(); return true; } }) },
  '../../hooks/use-responsive': { useResponsive: () => ({ width: 360, fontScale: 1, compact: false, contentWidth: 312 }) },
  '../../components/bulsa-form': { BackButton: 'Back', ReadState: 'Read', useUI: () => ({ error: { kind: 'error' } }) }, '../../components/bulsa-button': { BulsaButton: 'Button' }, '../../components/bulsa-screen': { BulsaScreen: 'Screen' },
  '../../components/overview-parts': { cardLook: () => ({}), EndLink: 'EndLink', Press: 'Press', useAmountFont: () => ({}) },
  '../../hooks/daily-store': { lowAmountsResource: {} }, '../../hooks/shared-data': { useSharedResource: () => ({ data: lowAmounts }) }, '../../lib/limit-warnings': load('src/lib/limit-warnings.ts'),
  '../../components/overview-pocket': { TotalHero:'TotalHero',useTotalLook:()=>({icon:'#111111'}) }, '../../components/money-text': { MoneyText: 'MoneyText', amountEm: value => value.length * 0.6 },
  '../../constants/raised': { buttonShadow: () => '' }, '../../constants/shape': load('src/constants/shape.ts'),
  '../../components/screen-top': {ScreenTop:({title,onBack,disabled,backLabel,children})=>({type:'View',props:{children:[{type:'Back',props:{title:backLabel,onPress:onBack,disabled}},{type:'Text',props:{accessibilityRole:'header',children:title}},children]}})},
  '../../hooks/money-privacy': { ...load('src/hooks/money-privacy.ts'), useMoneyHidden: () => moneyHidden },
  '../../components/bulsa-ui': {walletIdIcon:id=>({android:String(id)}), Chip: 'Chip', IconTile: 'IconTile', Icons: new Proxy({}, { get: (_, key) => ({ ios: String(key), android: String(key), web: String(key) }) }) },
  '../../storage/wallets': { setWalletFlags: async (...args) => { flagCalls.push(args); } },
  '../../lib/responsive': load('src/lib/responsive.ts'),
  '../../lib/money': load('src/lib/money.ts'),
};
// Every file asks for its neighbors by its own path; the mocks have one name for each.
let lowAmounts = [];
const get = name => {
  const path = name.replace(/^\.\//, 'components/').replace(/^(@\/|(\.\.\/)+)/, '');
  return mocks[name] ?? mocks['../../' + path] ?? mocks['@/' + path] ?? require(name);
};
function part(file) {
  const mod = { exports: {} };
  vm.runInThisContext('(function(require,module,exports){' + ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText + '})')(get, mod, mod.exports);
  return mod.exports;
}
const list = part('src/components/wallet-list.tsx');
mocks['../../components/wallet-list'] = list;
const mod = { exports: part('src/app/(tabs)/wallets.tsx') };
const drawn = new Set([...Object.values(list), mocks['../../components/screen-top'].ScreenTop]), back = tree => nodes(tree.props.header).find(node => node.type === 'Back');
const nodes = tree => Array.isArray(tree) ? tree.flatMap(nodes) : tree && typeof tree === 'object' ? drawn.has(tree.type) ? nodes(tree.type(tree.props)) : [tree, ...nodes(tree.props?.header), ...nodes(tree.props?.beside), ...nodes(tree.props?.children)] : [];
const text = tree => Array.isArray(tree) ? tree.map(text).join('') : tree && typeof tree === 'object' ? drawn.has(tree.type) ? text(tree.type(tree.props)) : [tree.props?.label, tree.props?.title, tree.props?.caption, tree.type === 'MoneyText' && mocks['../../hooks/money-privacy'].amountText(tree.props.centavos, moneyHidden), text(tree.props?.children)].filter(Boolean).join(' ') : tree == null || typeof tree === 'boolean' ? '' : String(tree);
const render = () => { cursor = 0; return mod.exports.default(); };
const named = (tree, label) => nodes(tree).find(node => node.props?.accessibilityLabel === label || (label.startsWith('Open ') && node.props?.accessibilityLabel?.startsWith(label + '.')));
const original = JSON.stringify(ledger);
for (const palette of Object.values(palettes.THEME_COLORS).flatMap(look => [look.light, look.dark])) {
  colors = palette; slots = []; routes = [];
  let tree = render(); const list = nodes(tree);
  const total = list.find(node => node.type ==='TotalHero');
  assert(total && list.indexOf(total) < list.indexOf(named(tree, 'Transfer Money Between Wallets')), 'Balance is the first financial summary');
  assert.equal(total.props.totalCentavos, 120025, 'Total Budget shows the ledger total unchanged');
  assert.equal(total.props.caption, '3 wallets included (1 hidden)');
  assert.equal(total.props.tall, true, 'The pocket has room for Adjust');
  assert.equal(total.props.beside.props.accessibilityLabel, 'About Your Balances', 'The about toggle stands beside "Total Budget"');
  assert(total.props.beside.props.style({ pressed: false }).some(style => style?.width >= 48 && style?.height >= 48), 'About toggle has a 48dp touch area');
  assert.match(text(named(tree, 'Adjust Total Budget')), /^Adjust$/);
  const add = list.find(node => node.type === 'Chip' && node.props.label === 'Add wallet');
  assert.equal(add.props.kind, 'add'); add.props.onPress(); assert.equal(routes.pop(), '/wallets/add');
  const transferRow = named(tree, 'Transfer Money Between Wallets');
  assert.match(text(transferRow), /Transfer Money/);
  assert.match(transferRow.props.accessibilityHint, /where the money comes from/);
  assert(transferRow.props.style({ pressed: false }).some(style => style?.minHeight >= 48), 'Transfer Money is a full button');
  assert.equal(list.filter(node => node.props?.accessibilityLabel?.startsWith('Open ')).length, 3, 'One row per visible wallet in one card');
  assert(!list.some(node => node.type === 'Switch'), 'Inclusion changes belong inside wallet details');
  assert.match(text(tree), /Set balance/); assert.match(text(tree), /Not included/);
  assert.doesNotMatch(text(named(tree, 'Open Cash')), /Not included/, 'Only excluded wallets say Not included');
  assert.match(text(named(tree, 'Open A very long bank wallet name & family savings')), /Not included.*550\.00/);
  assert.doesNotMatch(text(named(tree, 'Open New Wallet')), /₱/, 'An unset wallet shows Set balance instead of an amount');
  assert(named(tree, 'Set Starting Balance For New Wallet').props.style({ pressed: false }).some(style => style?.minHeight >= 48 && style?.minWidth >= 48), 'Set balance has a 48dp touch area');
  assert.doesNotMatch(text(tree), /Unassigned Money|General/); assert.match(text(tree), /hidden wallet.*still counts/);
  named(tree, 'Adjust Total Budget').props.onPress(); assert.equal(routes.pop(), '/edit-total-budget');
  for (const id of ['wallet-cash', 'bank', 'new']) {
    const wallet = ledger.balances.wallets.find(row => row.id === id);
    named(tree, `Open ${wallet.name}`).props.onPress(); assert.deepEqual(routes.pop(), { pathname: '/wallets/[id]', params: { id } });
  }
  assert(!named(tree, 'Open Hidden Wallet'));
  assert(!list.some(node => node.type === 'Chip' && node.props.label === 'Restore Wallet'), 'Restore chips only appear in the hidden-wallets view');
  assert.match(named(tree,'Open Cash').props.accessibilityLabel, /1,000.00.*Included in Total Budget/);
  assert.match(named(tree,'Open A very long bank wallet name & family savings').props.accessibilityLabel, /550.00.*Excluded from Total Budget/);
  named(tree, 'Set Starting Balance For New Wallet').props.onPress(); assert.deepEqual(routes.pop(), { pathname:'/wallets/[id]', params:{id:'new',setup:'entry'} });
  named(tree, 'About Your Balances').props.onPress(); tree = render(); assert.match(text(tree), /included wallets/);
  assert.equal(named(tree, 'About Your Balances').props.accessibilityState.expanded, true);
  named(tree, 'Hidden wallets').props.onPress(); tree = render();
  assert(!named(tree, 'Adjust Total Budget'), 'Adjust is hidden in the hidden-wallets view'); assert(!named(tree, 'Hidden wallets'));
  assert(named(tree, 'Open Hidden Wallet')); assert(!named(tree, 'Open Cash')); assert(tree.props.header);
  named(tree, 'Open Hidden Wallet').props.onPress(); assert.deepEqual(routes.pop(), {pathname:'/wallets/[id]', params:{id:'hidden'}}, 'An unset hidden wallet still opens full management');
  assert.match(named(tree,'Open Hidden Wallet').props.accessibilityLabel, /Starting balance not set.*Hidden/);
  assert.match(text(tree), /Hidden from new entries/);
  const restoreChip = named(tree, 'Restore Hidden Wallet');
  assert(restoreChip && restoreChip.type === 'Chip' && restoreChip.props.label === 'Restore Wallet' && restoreChip.props.kind === 'value', 'Each hidden wallet has a one-tap Restore Wallet chip');
  assert.equal(restoreChip.props.disabled, false);
  assert.equal(nodes(tree).filter(node => node.props?.label === 'Restore Wallet').length, 1, 'One Restore chip per hidden wallet');
  named(tree, 'Show Visible Wallets').props.onPress(); tree = render(); assert(named(tree, 'Open Cash')); assert(!tree.props.header);
  named(tree, 'Hidden wallets').props.onPress(); tree = render();
  assert.equal(back(tree).props.title, '‹ Back to Wallets'); back(tree).props.onPress(); assert(named(render(), 'Open Cash'));
}
for (const patch of [{ loading: true }, { error: 'Read failed' }, { balances: null }]) {
  const previous = ledger; ledger = { ...ledger, ...patch }; slots = []; let tree = render();
  assert(nodes(tree).some(node => node.type === 'Read')); assert(!named(tree, 'Adjust Total Budget')); assert(!named(tree, 'Open Cash'));
  focus(); tree = render(); named(tree, 'Transfer Money Between Wallets').props.onPress(); assert.equal(routes.pop(), '/transfer');
  ledger = previous;
}
assert.equal(JSON.stringify(ledger), original, 'Rendering and navigation never mutate money');
assert.deepEqual(flagCalls, [], 'Rendering, navigation and view switches never change wallet flags');
(async () => {
  // Restore chip: same storage call as wallet details' Restore Wallet (unhide only), then the list reloads.
  colors = palettes.LightColors; slots = []; reloads = 0;
  let tree = render(); named(tree, 'Hidden wallets').props.onPress(); tree = render();
  named(tree, 'Restore Hidden Wallet').props.onPress();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(flagCalls, [['hidden', { hidden: false }]], 'Restore unhides only that wallet and never changes inclusion or balances');
  assert.equal(reloads, 1, 'The list refreshes after a restore');
  assert.equal(JSON.stringify(ledger), original);
  saveBusy = true; tree = render();
  assert.equal(named(tree, 'Restore Hidden Wallet').props.disabled, true, 'Restore is disabled while a save runs');
  named(tree, 'Restore Hidden Wallet').props.onPress(); await new Promise(resolve => setImmediate(resolve));
  assert.equal(flagCalls.length, 1, 'A busy Restore press does nothing');
  saveBusy = false; saveError = 'Could not save.'; tree = render();
  assert(nodes(tree).some(node => node.type === 'Text' && node.props.children === 'Could not save.' && node.props.accessibilityLiveRegion === 'polite'), 'A failed restore shows its error');
  named(tree, 'Show Visible Wallets').props.onPress(); tree = render();
  assert(!nodes(tree).some(node => node.props?.children === 'Could not save.'), 'Restore errors belong to the hidden view');
  saveError = '';
  // Hidden view (finding #7): phone Back and switching tabs both return to the visible list.
  assert(!/\buseRouter\b/.test(fs.readFileSync('src/app/(tabs)/wallets.tsx', 'utf8')), 'Every Wallets push goes through the double-tap guarded router');
  slots = []; navListeners = {}; tree = render(); const blur = focus();
  assert.equal(backPress(), false, 'Phone Back on the normal list is left to the tabs');
  named(tree, 'Hidden wallets').props.onPress(); tree = render();
  assert.equal(backPress(), true, 'Phone Back in the Hidden view is handled by Wallets'); tree = render();
  assert(named(tree, 'Open Cash') && !tree.props.header, 'Phone Back returns to the visible list, like ‹ Back to Wallets');
  named(tree, 'Hidden wallets').props.onPress(); tree = render();
  navListeners.state({ data: { state: { index: 1, routes: [{ name: 'index' }, { name: 'wallets' }] } } }); tree = render();
  assert(named(tree, 'Open Hidden Wallet'), 'A screen opened on top of Wallets keeps the Hidden view for Back');
  navListeners.state({ data: { state: { index: 3, routes: [{ name: 'index' }, { name: 'wallets' }, { name: 'budgets' }, { name: 'activity' }] } } }); tree = render();
  assert(named(tree, 'Open Cash') && !tree.props.header, 'Switching tabs resets Wallets to the visible list');
  blur(); assert.equal(backPress, null, 'Phone Back handling stops when Wallets loses focus');
  params = { view: 'hidden' }; slots = []; navListeners = {}; tree = render();
  assert(named(tree, 'Open Hidden Wallet') && !navListeners.state, 'Opened with view=hidden, the Hidden view stays when tabs change');
  params = {};
  console.log('Wallets clarity passed: balance-first hierarchy, named routes, setup cue, no list switches, themes, hidden/excluded/unassigned states, one-tap restore and safe read failures.');
})().catch(error => { console.error(error); process.exit(1); });

