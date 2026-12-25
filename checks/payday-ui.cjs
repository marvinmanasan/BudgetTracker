// Until sahod: what the pocket, the envelopes and the what-if say in every state, the setup form, and the card on Overview.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), ts = require('typescript');

// Draws a screen with plain objects: function components are called, and their state is kept by place.
let slots = new Map(), place = '', at = 0;
const react = {
  memo: part => part, useMemo: make => make(), useCallback: work => work, useEffect() {}, useRef: first => react.useState({ current: first })[0],
  useSyncExternalStore: (_, read) => read(),
  useState(first) { const key = `${place}#${at++}`; if (!slots.has(key)) slots.set(key, typeof first === 'function' ? first() : first); return [slots.get(key), next => slots.set(key, typeof next === 'function' ? next(slots.get(key)) : next)]; },
};
function draw(node, path = 'root') {
  if (Array.isArray(node)) return node.flatMap((child, i) => draw(child, `${path}/${child?.key ?? i}`));
  if (!node || typeof node !== 'object') return node === false || node == null ? [] : [node];
  if (typeof node.type === 'function') {
    const own = `${path}/${node.type.name}`; let out;
    // State set while drawing draws again, as React does.
    for (let tries = 0, before; tries < 5; tries++) { place = own; at = 0; before = [...slots.values()]; out = node.type(node.props ?? {}); if ([...slots.values()].slice(0, before.length).every((value, i) => value === before[i])) break; }
    return draw(out, own);
  }
  const { children, header, footer, renderTrigger, ...props } = node.props ?? {};
  return [{ type: node.type, props, inside: [header, children, renderTrigger?.(() => {}), footer].flatMap((part, i) => draw(part, `${path}/${i}`)) }];
}
const all = tree => tree.flatMap(node => node?.inside ? [node, ...all(node.inside)] : []);
const words = tree => tree.map(node => node?.inside ? (node.props.title ?? '') + words(node.inside) : String(node)).join('');
const jsx = (type, props, key) => ({ type, props, key });
const { createLoader } = require('./load-typescript.cjs');
function loadScreen(file, mocks, load) {
  const cache = new Map();
  const open = name => {
    if (cache.has(name)) return cache.get(name).exports;
    const module = { exports: {} }; cache.set(name, module);
    const code = ts.transpileModule(fs.readFileSync(name, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
    vm.runInThisContext(`(function(require,module,exports){${code}\n})`, { filename: name })(asked => {
      if (Object.hasOwn(mocks, asked)) return mocks[asked];
      const target = path.resolve(path.dirname(name), asked);
      return fs.existsSync(`${target}.tsx`) ? open(`${target}.tsx`) : load(`${target}.ts`);
    }, module, module.exports);
    return module.exports;
  };
  return open(path.resolve(file));
}

const parts = new Proxy({}, { get: (_, name) => name === '__esModule' ? undefined : String(name) });
const routes = [], theme = { dark: false, preferences: { themeStyle: 'stitched' }, saving: false, save: async () => true };
let focused = true;
const native = {
  react, 'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: ({ children }) => children }, 'react-native': { Pressable: 'Pressable', Text: 'Text', TextInput: 'TextInput', View: 'View', StyleSheet: { create: s => s, absoluteFill: {} }, Platform: { OS: 'android' }, BackHandler: { addEventListener: () => ({ remove() {} }) }, useWindowDimensions: () => ({ width: 390, fontScale: 1 }) },
  'react-native-reanimated': { default: { View: 'View' }, useSharedValue: value => ({ get: () => value, set() {} }), useAnimatedStyle: f => f(), withTiming: v => v, withDelay: (_, v) => v, Easing: { bezier() {}, out() {} } },
  'react-native-svg': Object.fromEntries(['default', 'G', 'Path', 'Rect', 'Text'].map(name => [name, `Svg${name}`])), 'react-native-safe-area-context': { useSafeAreaInsets: () => ({ bottom: 0 }) },
  'expo-router': { useIsFocused: () => focused, useFocusEffect() {}, useCanGoBack: () => true, Redirect: 'Redirect' },
  '../hooks/use-safe-router': { useSafeRouter: () => Object.fromEntries(['push', 'replace', 'back', 'goToTab'].map(name => [name, to => routes.push([name, to])])) },
  '../hooks/use-responsive': { useResponsive: () => ({ width: 390, contentWidth: 342, screenPadding: 24, fontScale: 1 }) },
  '../services/feedback': { feedback() {}, interactionSound() {}, typingSound() {}, withInteractionSound: work => work },
  './bulsa-ui': { SegmentedControl: 'Segments', Icons: parts }, './bulsa-symbol': { BulsaSymbol: 'Symbol' }, './bulsa-button': { BulsaButton: 'Button' }, './motion-views': { SelectionFade: 'Fade' },
  '../constants/motion': { Motion: {} }, '../constants/type': { displayText: () => ({}) }, './pocket': { FabricPanel: 'Panel', Pocket: 'Pocket' },
};
native['../components/bulsa-ui'] = native['./bulsa-ui'];
native['./days-button'] = native['../components/days-button'] = { DaysButton: 'Button' };
const fields = { BackButton: 'Back', ReadState: 'ReadState', RefreshError: 'RefreshError', useUI: () => new Proxy({}, { get: () => ({}) }) };
Object.assign(native, { './bulsa-form': fields, '../components/bulsa-form': fields, './bulsa-screen': { BulsaScreen: 'Screen' }, '../components/bulsa-screen': { BulsaScreen: 'Screen' }, '../components/bulsa-button': { BulsaButton: 'Button' } });

globalThis.requestIdleCallback = () => {};
const settle = async () => { for (let i = 0; i < 4; i++) await new Promise(resolve => setImmediate(resolve)); };
let today = '2026-12-22', hidden = false, saves = [], fail = false, guard, toast = '', left = 0;
const storage = { getPaydayPlan: async () => null, savePaydayPlan: async plan => { saves.push(plan); if (fail) throw new Error('Disk full'); return plan; }, clearPaydayPlan: async () => { saves.push('clear'); return null; } };
const none = { getNoSpendDays: async () => [], getEarnedPatches: async () => [], getQuickAdds: async () => [], getBills: async () => ({ bills: [], months: [] }), getLowAmounts: async () => [] };
const state = { ledger: { data: null, balances: null, error: '', staleError: '', reload() {} }, rules: [], month: null, loaded: true };
const load = createLoader({ react, '../storage/payday': storage, '../storage/no-spend': none, '../storage/patches': none, '../storage/quick-adds': none, '../storage/bills': none, 'expo-router': native['expo-router'],
  './use-ledger': { useLedger: () => state.ledger }, './use-current-date': { useCurrentDate: () => today },
  './use-spending-limits': { useSpendingLimits: () => ({ rules: state.rules, loaded: state.loaded, error: '', staleError: '', reload() {} }) }, './use-budget-periods': { useBudgetPeriods: () => noPeriods },
  './use-monthly-limit': { useMonthlyLimit: month => ({ value: state.month, resolvedMonth: month, error: '', staleError: '', reload() {} }) },
  ...Object.fromEntries(['grain-leather', 'grain-denim', 'fabric-canvas', 'fabric-banig'].map(name => [`../../assets/images/${name}.png`, name])) });
const noPeriods = { periods: [], loaded: true, error: '', staleError: '', reload() {} };
theme.colors = load('src/constants/bulsa.ts').LightColors;
Object.assign(native, {
  '../hooks/use-bulsa-theme': { useBulsaTheme: () => theme ,useBulsaLook:() => theme }, '../hooks/use-current-date': { useCurrentDate: () => today }, '../hooks/money-privacy': { HIDDEN_AMOUNT: '₱••••', useMoneyHidden: () => hidden },
  '../hooks/use-ledger': { useSaveAction: () => ({ busy: false, error: '', clearError() {}, run: async work => { try { return await work() !== false; } catch (error) { toast = error.message; return false; } } }) },
  '../hooks/use-discard-guard': { useDiscardGuard: dirty => { guard = dirty; return { discardPopup: null, allowLeave: () => { left++; } }; } },
  './budget-calendar': { BudgetCalendar: 'Calendar' }, './confirm-popup': { ConfirmPopup: 'Confirm' }, './header-delete-button': { HeaderDeleteButton: 'Clear' }, './saved-toast': { showSavedMessage: text => { toast = text; } },
  './money-text': { amountFont() {}, fitAmount: () => 1, POCKET_AMOUNT: { size: 42, lineHeight: 48 }, POCKET_AMOUNT_SHIFT: { stitched: { overview: -4 } } },
});
const { paydayResource } = load('src/hooks/daily-store.ts'), hook = load('src/hooks/use-payday.ts');
const { default: Payday } = loadScreen('src/app/payday.tsx', native, load), { PaydayLowCard } = loadScreen('src/components/payday-card.tsx', native, load);
const { PaydayForm, paydayDraft, draftPlan } = loadScreen('src/components/payday-form.tsx', native, load), { sobreLayout } = loadScreen('src/components/payday-sobres.tsx', native, load);

const plan = (more = {}) => ({ cadence: 'semimonthly', anchorDate: '2026-12-31', lowPerDayCentavos: 15000, showLowFirst: true, ...more });
const monthly = { id: 'm', cadence: 'Monthly', startDate: '2026-01-01', endDate: null, limitCentavos: 1000000, allocations: '[]' };
function records({ spent = 0, total = 5397100, limit = true, income, configured = true } = {}) {
  const transactions = [...spent ? [{ id: 'e', type: 'expense', amountCentavos: spent, category: 'Food', date: '2026-12-10', walletId: 'c' }] : [], ...income ? [{ id: 'i', type: 'income', amountCentavos: 100, category: 'Pay', date: income, walletId: 'c' }] : []];
  state.ledger = { ...state.ledger, data: { wallets: [], transactions, transfers: [], changes: [] }, balances: { totalCentavos: total, wallets: [{ configured }] } };
  state.rules = limit ? [monthly] : [];
}
let type = Payday, props = {}, tree;
const look = () => all(tree = draw({ type, props }));
const text = () => { look(); return words(tree); };
const open = (next, more = {}) => { slots = new Map(); type = next; props = more; routes.length = 0; };
const label = wanted => look().find(node => node.props.accessibilityLabel?.startsWith(wanted));
const button = title => look().find(node => node.type === 'Button' && node.props.title === title);
const pick = at => label(`Spend today, ${['₱0', '₱100', '₱300', '₱600'][at]}`).props.onPress();
const envelopes = () => look().find(node => node.props.accessibilityRole === 'image').props.accessibilityLabel;

(async () => {
  // Reading, not set up, and cleared.
  open(Payday); assert(look().some(node => node.type === 'ReadState' && node.props.loading));
  records({ spent: 877450 }); paydayResource.put(null); assert.equal(look().find(node => node.type === 'Redirect').props.href, '/payday-setup');
  paydayResource.put(plan()); assert.match(text(), /9 days until sahod/);
  paydayResource.put(null); assert(!look().some(node => node.type === 'Redirect'), 'Cleared while open: the screen offers setup instead of jumping there'); assert(button('Set Your Payday'));

  // Counting, with the limit as the smaller share: ₱1,225.50 over the 10 days left in the month.
  paydayResource.put(plan()); hidden = true;
  assert.match(text(), /You can spend₱122a day₱1,225\.50 left to spend/, 'Real, even with money hidden on Overview'); hidden = false;
  assert.equal(envelopes(), '9 envelopes, December 22 to December 30, holding ₱122 each'); assert.match(text(), /Pick an amount to see the days after\./);
  assert(!label('Monthly limit'), 'The limit has a row only when it is passed'); label('Next sahod, Thu, Dec 31').props.onPress(); assert.deepEqual(routes.pop(), ['push', '/payday-setup']);
  pick('2'); assert.match(text(), /₱102a day from tomorrow/); assert.match(text(), /The other 8 days get ₱102 each, ₱20 less\./); assert.match(envelopes(), /holding ₱300 today and ₱102 on the other days/);
  pick('0'); assert.match(text(), /get ₱136 each, ₱14 more\./); pick('0'); assert.match(text(), /Pick an amount/, 'A second tap takes the pick back'); assert.deepEqual(saves, [], 'What-if saves nothing');
  records({ spent: 999900 }); pick('1'); assert.match(text(), /That is ₱99\.00 over your monthly limit\./); pick('1');

  // Midnight while it is open: one day less, one envelope less, and the pick stays.
  records({ spent: 877450 }); pick('0'); today = '2026-12-23'; assert.match(text(), /8 days until sahod/); assert.match(envelopes(), /^8 envelopes, December 23 to December 30/); assert.match(text(), /The other 7 days get/); pick('0');
  today = '2026-12-31'; assert.match(text(), /Sahod today/); today = '2027-01-01'; assert.match(text(), /14 days until sahod/, 'The count goes on to the next payday'); today = '2026-12-22'; assert.match(text(), /9 days until sahod/);

  // Over the limit.
  records({ spent: 1064050, limit: false }); state.month = 1000000; assert.match(text(), /₱640\.50 over your monthly limit/, 'A limit set for the month alone counts too'); state.month = null;
  records({ spent: 1064050 }); assert.match(text(), /₱0a day₱640\.50 over your monthly limit/); assert.match(text(), /You still have ₱53,971\.00 in Total Budget\. Your monthly limit starts again on January 1\./);
  assert.equal(envelopes(), '9 empty envelopes, December 22 to December 30'); label('Monthly limit, ₱10,640.50 spent of ₱10,000.00').props.onPress(); assert.deepEqual(routes.pop(), ['goToTab', '/budgets']); assert.match(text(), /Pick an amount to see what changes/);
  pick('0'); assert.match(text(), /You stay at ₱640\.50 over\./); pick('1'); assert.match(text(), /₱100 today makes it ₱740\.50 over\./); assert.match(text(), /₱0a day₱640/, 'The pocket stays as it is'); pick('1');

  // No limit, and no money.
  records({ limit: false }); assert.match(text(), /₱5,996a day₱53,971\.00 in Total Budget/);
  records({ limit: false, total: 0 }); assert.match(text(), /There is no money in Total Budget/); button('Add Income').props.onPress(); assert.deepEqual(routes.pop(), ['push', { pathname: '/entry', params: { type: 'income' } }]);
  records({ limit: false, total: 0, configured: false }); button('Set Up Wallets').props.onPress(); assert.deepEqual(routes.pop(), ['goToTab', '/wallets']);

  // The last day, and more than 14 days.
  today = '2026-12-30'; records({ limit: false, total: 100000 }); assert.match(text(), /1 day until sahod/); assert.match(text(), /₱1,000today/); pick('2'); assert.match(text(), /Sahod is tomorrow\. ₱700 would be left for today\./); pick('2');
  today = '2026-12-22'; paydayResource.put(plan({ cadence: 'monthly', anchorDate: '2027-01-21' })); assert.match(text(), /30 days until sahod/); assert.match(text(), /And 16 more days\./); assert.match(envelopes(), /^14 envelopes, December 22 to January 4/);

  // Sahod today, until an income is recorded that day.
  today = '2026-12-31'; paydayResource.put(plan()); records({ limit: false }); assert.match(text(), /Sahod today/); assert.match(text(), /Next one in15 daysFriday, January 15/); assert.match(envelopes(), /^14 empty/);
  assert.match(text(), /And 1 more day\. They fill up when you add your sahod\./); assert(button('Add Income')); assert(!label('Spend today'));
  records({ limit: false, income: '2026-12-31' }); assert.match(text(), /15 days until sahod/); assert.match(text(), /You can spend/); assert(!button('Add Income'));

  // One date: today, then past.
  paydayResource.put(plan({ cadence: 'once' })); records(); assert.match(text(), /Sahod today/); assert(button('Add Income')); today = '2027-01-01'; assert.match(text(), /Set your next payday/); button('Set Next Payday').props.onPress(); assert.deepEqual(routes.pop(), ['push', '/payday-setup']);

  // The switch moves with the tap and goes back when the save fails.
  today = '2026-12-22'; paydayResource.put(plan()); const flip = () => look().find(node => node.props.accessibilityRole === 'switch');
  fail = true; flip().props.onPress(); assert.equal(flip().props.accessibilityState.checked, false); flip().props.onPress(); assert.equal(saves.length, 1, 'One save at a time'); await settle(); assert.equal(flip().props.accessibilityState.checked, true); assert.match(text(), /Disk full/); fail = false;
  flip().props.onPress(); await settle(); assert.equal(paydayResource.get().data.showLowFirst, false); assert.equal(flip().props.accessibilityState.checked, false); saves = [];

  // The card on Overview.
  records({ spent: 877450 }); open(PaydayLowCard); assert.deepEqual(look(), [], 'Switch off'); paydayResource.put(plan({ lowPerDayCentavos: 12200 })); assert.deepEqual(look(), [], '₱122.55 is not below ₱122');
  paydayResource.put(plan()); assert.match(text(), /Petsa de peligro₱122 a day\. 9 days until sahod\./); look()[1].props.onPress?.(); label('Petsa de peligro').props.onPress(); assert.deepEqual(routes.pop(), ['push', '/payday']);
  hidden = true; for (const spent of [877450, 1064050]) { records({ spent }); assert.match(text(), /₱•••• a day\. 9 days/); const said = text() + look().map(node => node.props.accessibilityLabel ?? '').join(); assert.doesNotMatch(said, /₱\d|limit/, 'No amount, and no hint that it is over'); assert(label('Petsa de peligro, Amount hidden.')); }
  hidden = false; paydayResource.put(null); assert.deepEqual(look(), []);

  // The setup form.
  const preview = (cadence, anchorDate, from = '2026-12-22') => hook.paydayPreview({ cadence, anchorDate }, from).text;
  // Weekly from a Thursday nine days away is also paid this Thursday, so that one is named.
  assert.deepEqual([preview('weekly', '2026-12-31'), preview('biweekly', '2026-12-31'), preview('semimonthly', '2026-12-31'), preview('monthly', '2026-12-31'), preview('once', '2026-12-31')], ['Next are Dec 24 and Dec 31', 'Then Jan 14 and Jan 28', 'Then Jan 15 and Jan 31', 'Then Jan 31 and Feb 28', 'It does not repeat']);
  assert.equal(preview('biweekly', '2026-12-10'), 'Next are Dec 24 and Jan 7', 'A past date starts from the real next one'); assert.equal(preview('weekly', '2027-03-04'), 'Next are Dec 24 and Dec 31'); assert.equal(preview('once', '2026-12-21'), 'Choose today or a later date');
  assert.deepEqual(draftPlan(paydayDraft(null, today), today), plan(), 'Starts with the 15th and the end of the month, ₱150 and the switch on');
  open(PaydayForm, { initial: null }); look(); assert.equal(guard, false); assert(!look().some(node => node.type === 'Clear')); assert.equal(look().filter(node => node.props.accessibilityRole === 'radio').length, 5);
  label('One date').props.onPress(); look(); assert.equal(guard, true, 'Unsaved changes ask before leaving');
  look().find(node => node.type === 'Calendar').props.onChange('12-20-2026'); button('Save Payday').props.onPress(); await settle(); assert.equal(toast, 'Choose today or a later date for your payday.'); assert.deepEqual(saves, []);
  look().find(node => node.type === 'Calendar').props.onChange('12-24-2026'); label('Low amount for one day').props.onChangeText('1,5'); button('Save Payday').props.onPress(); await settle(); assert.match(toast, /low amount/); assert.deepEqual(saves, []);
  label('Low amount for one day').props.onChangeText('200.50'); assert.match(text(), /less than ₱200\.50 a day/); button('Save Payday').props.onPress(); await settle();
  assert.deepEqual(saves.pop(), plan({ cadence: 'once', anchorDate: '2026-12-24', lowPerDayCentavos: 20050 })); assert.equal(toast, 'Payday saved.'); assert.equal(left, 1); assert.deepEqual(routes.pop(), ['replace', '/payday'], 'The first time, it shows the result');
  open(PaydayForm, { initial: plan({ cadence: 'biweekly' }) }); label('Weekly').props.onPress(); button('Save Payday').props.onPress(); await settle(); assert.equal(saves.pop().cadence, 'weekly'); assert.equal(routes.pop()[0], 'back');
  look().find(node => node.type === 'Clear').props.onPress(); const ask = look().find(node => node.type === 'Confirm'); assert.equal(ask.props.keepLabel, 'Keep Payday'); assert.equal(saves.length, 0); ask.props.onConfirm(); await settle(); assert.equal(saves.pop(), 'clear'); assert.equal(paydayResource.get().data, null); assert.equal(routes.pop()[0], 'back');

  // Envelopes: nine in one row as drawn, then rows of seven. A few days stay together.
  assert.equal(sobreLayout(342, 9, true, 1).pitch, 39); assert.equal(sobreLayout(342, 14, true, 1).pitch, 52); assert.equal(sobreLayout(342, 14, false, 1).rows, 2); assert.equal(sobreLayout(342, 2, true, 1).pitch, 52); assert(sobreLayout(288, 9, true, 1).pitch > 30);
  console.log('Payday screen checks passed.');
})().catch(error => { console.error(error); process.exit(1); });
