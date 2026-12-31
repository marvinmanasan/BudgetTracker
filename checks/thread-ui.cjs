// The thread month: the right buttons on the right days, the ₱0 choice, and one stitch that sews itself once.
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
  'react-native-svg': Object.fromEntries(['default', 'Circle', 'G', 'Path', 'Rect', 'Text'].map(name => [name, `Svg${name}`])), 'react-native-safe-area-context': { useSafeAreaInsets: () => ({ bottom: 0 }) },
  'expo-router': { useIsFocused: () => focused, useFocusEffect() {}, useCanGoBack: () => true, Redirect: 'Redirect' },
  '../hooks/use-safe-router': { useSafeRouter: () => Object.fromEntries(['push', 'replace', 'back', 'goToTab'].map(name => [name, to => routes.push([name, to])])) },
  '../hooks/use-responsive': { useResponsive: () => ({ width: 390, contentWidth: 342, screenPadding: 24, fontScale: 1 }) },
  '../hooks/money-privacy': { useMoneyHidden: () => false, HIDDEN_AMOUNT: '₱••••' },
  '../services/feedback': { feedback() {}, interactionSound() {}, typingSound() {}, withInteractionSound: work => work },
  './bulsa-ui': { SegmentedControl: 'Segments', Icons: parts }, './bulsa-symbol': { BulsaSymbol: 'Symbol' }, './bulsa-button': { BulsaButton: 'Button' }, './motion-views': { SelectionFade: 'Fade' },
  '../constants/motion': { Motion: { sewWait: 200 } }, '../constants/type': { displayText: () => ({}) }, './pocket': { FabricPanel: 'Panel', Pocket: 'Pocket' },
};
native['../components/bulsa-ui'] = native['./bulsa-ui'];
const top = { ScreenTop: ({ title, onBack, disabled, children }) => jsx('View', { children: [jsx('Back', { onPress: onBack, disabled }), jsx('Text', { children: title }), children] }) };
const fields = { BackButton: 'Back', ReadState: 'ReadState', RefreshError: 'RefreshError', useUI: () => new Proxy({}, { get: () => ({}) }) };
Object.assign(native, { './bulsa-form': fields, '../components/bulsa-form': fields, './bulsa-screen': { BulsaScreen: 'Screen' }, '../components/bulsa-screen': { BulsaScreen: 'Screen' }, '../components/bulsa-button': { BulsaButton: 'Button' }, './screen-top': top, '../components/screen-top': top, '../components/bulsa-symbol': native['./bulsa-symbol'] });

globalThis.requestIdleCallback = () => {};
let today = '2026-12-22', marked = [{ date: '2026-12-06', createdAt: 'x' }], hold = null, fail = false, saves = [];
const settle = () => new Promise(resolve => setImmediate(resolve));
const storage = {
  markNoSpendDay: async date => { saves.push(['mark', date]); if (hold) await hold; if (fail) throw new Error('Disk full'); return marked = [...marked, { date, createdAt: 'x' }]; },
  unmarkNoSpendDay: async date => { saves.push(['unmark', date]); return marked = marked.filter(day => day.date !== date); },
};
const none = { getNoSpendDays: async () => marked, getEarnedPatches: async () => [], getPaydayPlan: async () => null, getQuickAdds: async () => [], getLedger: async () => null, getSavings: async () => null, getBills: async () => null, getLowAmounts: async () => [], getSpendingLimits: async () => [], getBudgetPeriods: async () => [], getMonthlyLimits: async () => [] };
const load = createLoader({ react, '../storage/no-spend': { ...none, ...storage }, '../storage/patches': none, '../storage/day-amounts': none, '../storage/payday': none, '../storage/quick-adds': none, '../storage/wallets': none, '../storage/savings': none, '../storage/bills': none, '../storage/spending-limits': none, '../storage/budget-periods': none, '../storage/budgets': none, 'expo-router': native['expo-router'],
  './use-refresh-on-new-month': { useRefreshOnNewMonth() {} },
  ...Object.fromEntries(['grain-leather', 'grain-denim', 'fabric-canvas', 'fabric-banig'].map(name => [`../../assets/images/${name}.png`, name])) });
theme.colors = load('src/constants/bulsa.ts').LightColors;
native['../hooks/use-bulsa-theme'] = { useBulsaTheme: () => theme ,useBulsaLook:() => theme };
native['../hooks/use-current-date'] = { useCurrentDate: () => today };
const stitch = { DaySymbol: 'DaySymbol', MonthMark: 'MonthMark' };
const daysButton = { DaysButton: 'Button' };
Object.assign(native, { './stitches': stitch, '../components/stitches': stitch, './days-button': daysButton, '../components/days-button': daysButton });
const { ledgerResource } = load('src/hooks/ledger-store.ts'), { billsResource, dayAmountsResource, noSpendResource } = load('src/hooks/daily-store.ts'), { spendingLimitsResource } = load('src/hooks/use-spending-limits.ts'), { budgetPeriodsResource } = load('src/hooks/use-budget-periods.ts'), { monthlyLimitsResource } = load('src/hooks/use-monthly-limit.ts'), { savingsResource } = load('src/hooks/use-savings.ts');

const expense = date => ({ id: `e${date}`, type: 'expense', amountCentavos: 100, category: 'Food', date, paymentMethod: 'x', walletId: 'c' });
const ledger = transactions => ({ wallets: [], transactions, transfers: [], changes: [] });
const records = [expense('2026-10-30'), expense('2026-12-05'), { ...expense('2026-12-07'), type: 'income' }, expense('2026-12-21')];
const show = more => ledgerResource.put(ledger([...records, ...more]));

const { default: Thread } = loadScreen('src/app/thread.tsx', native, load), { monthLayout, changedDay, withChange } = loadScreen('src/components/thread-month.tsx', native, load);

const look = () => all(draw({ type: Thread, props: {} }));
const label = wanted => look().find(node => node.props.accessibilityLabel === wanted);
const button = title => look().find(node => node.type === 'Button' && node.props.title === title);
const sheet = () => look().find(node => node.props.accessibilityViewIsModal === true);
// The marks that move, day by day. The last one of a day is the one that stays.
const moving = () => look().filter(node => node.type === 'DaySymbol' && node.props.size === 32).map(node => node.props.mark);

(async () => {
  assert.equal(look().some(node => node.type === 'ReadState' && node.props.loading), true, 'Until the records are read, no thread is guessed');
  show([]); noSpendResource.put(marked); savingsResource.put({ goals: [], contributions: [] });
  spendingLimitsResource.put([]); budgetPeriodsResource.put([]); monthlyLimitsResource.put([]); billsResource.put({ bills: [], months: [] }); dayAmountsResource.put([]);

  // The month.
  assert(words(draw({ type: Thread, props: {} })).includes('December'));
  assert.equal(label('Days recorded, 4') && label('Days within budget, 1') && label('Days missed, 17') ? true : false, true, 'The counts');
  const days = look().filter(node => node.type === 'Pressable' && /, December \d+, /.test(node.props.accessibilityLabel ?? ''));
  assert.equal(days.length, 31, 'Every day has its own touch area');
  for (const day of days) { const { height, width } = day.props.style({ pressed: false }); assert(height >= 48); assert(width + day.props.hitSlop.left + day.props.hitSlop.right >= 48); assert.equal(day.props.accessibilityRole, 'button'); }
  assert.deepEqual(['Sunday, December 6, within budget', 'Monday, December 7, recorded', 'Saturday, December 19, missed', 'Tuesday, December 22, today, nothing yet', 'Wednesday, December 23, blank'].map(name => label(name)?.props.disabled), [false, false, false, false, true]);
  assert.equal(look().filter(node => node.type === 'SvgText' && Number(words(node.inside)) === 22)[0].props.fontWeight, '700', 'Today stands out');
  assert.deepEqual(moving(), [], 'Nothing moves when the screen opens');

  // Arrows: down to the first record, never into the future.
  assert.equal(label('Next Month').props.disabled, true);
  label('Previous Month').props.onPress(); assert(label('Sunday, November 1, missed')); assert(button('Add What You Missed on November 30')); assert(!button('Spent Nothing Today'), 'Today is not on this page');
  label('Previous Month').props.onPress(); assert(label('Friday, October 30, recorded')); assert.equal(label('Thursday, October 29, blank').props.disabled, true, 'Before the first record');
  assert.equal(label('Previous Month').props.disabled, true);
  label('Next Month').props.onPress(); label('Next Month').props.onPress(); assert.equal(label('Next Month').props.disabled, true); assert.deepEqual(moving(), [], 'Turning pages sews nothing');

  // A loose day: Add Expense for that date.
  assert.equal(sheet(), undefined);
  label('Saturday, December 19, missed').props.onPress();
  assert.match(words([sheet()]), /Saturday, December 19Nothing is recorded on this day\./);
  button('Add Expense').props.onPress();
  assert.deepEqual(routes.pop(), ['push', { pathname: '/entry', params: { type: 'expense', date: '2026-12-19' } }]); assert.equal(sheet(), undefined, 'Closed on the way out');

  // ₱0 that day: sewn once, a second tap while it saves is ignored, and it can be taken back.
  label('Saturday, December 19, missed').props.onPress();
  let done; hold = new Promise(resolve => { done = resolve; });
  button('Spent Nothing That Day').props.onPress(); button('Spent Nothing That Day').props.onPress();
  assert.deepEqual(saves, [['mark', '2026-12-19']]); done(); hold = null; await settle(); await settle();
  assert(label('Saturday, December 19, within budget')); assert.deepEqual(moving(), ['loose', 'star'], 'The loose thread goes and the new star lands'); assert(label('Days within budget, 2'));
  assert.match(words([sheet()]), /Nothing was spent on this day\./); assert(label('Days missed, 16'));
  assert.equal(button('Spent Nothing That Day').props.selected, true);
  button('Spent Nothing That Day').props.onPress(); await settle(); await settle();
  assert(label('Saturday, December 19, missed')); assert.deepEqual(moving(), ['star', 'loose'], 'and the same marks turn back'); assert.deepEqual(saves.pop(), ['unmark', '2026-12-19']);
  fail = true; button('Spent Nothing That Day').props.onPress(); await settle(); await settle(); fail = false;
  assert.match(words([sheet()]), /Disk full/); assert(label('Saturday, December 19, missed'), 'A failed save changes nothing');
  button('Spent Nothing That Day').props.onPress(); await settle(); await settle(); assert.doesNotMatch(words([sheet()]), /Disk full/, 'and can be tried again');

  // Not offered on a day with an expense, still offered on a day with only an income.
  label('Saturday, December 5, recorded').props.onPress(); assert(sheet()); assert(!button('Spent Nothing That Day')); assert(button('Add Expense'));
  label('Monday, December 7, recorded').props.onPress(); assert(button('Spent Nothing That Day'));
  label('Close').props.onPress(); assert.equal(sheet(), undefined);

  // Saved on another screen: it waits for this one, then sews once.
  label('Previous Month').props.onPress(); look(); label('Next Month').props.onPress(); assert.deepEqual(moving(), [], 'A sewn stitch is never sewn again');
  focused = false; show([expense('2026-12-22')]); assert(label('Tuesday, December 22, today, nothing yet')); assert.deepEqual(moving(), []);
  focused = true; assert(label('Tuesday, December 22, recorded')); assert.deepEqual(moving(), ['sewn'], 'Today has no mark to take away'); assert(!button('Spent Nothing Today'), 'Today has an expense');
  show([]); assert(button('Spent Nothing Today')); assert.deepEqual(moving(), ['sewn'], 'Undo lifts the stitch off again');
  button('Spent Nothing Today').props.onPress(); await settle(); await settle(); assert.equal(button('Spent Nothing Today').props.selected, true);
  button('Spent Nothing Today').props.onPress(); await settle(); await settle(); assert(button('Spent Nothing Today'), 'A second tap takes it back');

  // An expense turns a star into a stitch, and deleting it brings the star back.
  show([expense('2026-12-06')]); assert(label('Sunday, December 6, recorded')); assert.deepEqual(moving().slice(-2), ['star', 'sewn']);
  show([]); assert(label('Sunday, December 6, within budget')); assert.deepEqual(moving().slice(-2), ['sewn', 'star']);

  // Midnight, also into a new month.
  today = '2026-12-23'; assert(label('Tuesday, December 22, missed')); assert(label('Wednesday, December 23, today, nothing yet')); assert.deepEqual(moving(), [], 'Midnight sews nothing');
  today = '2027-01-01'; assert(label('Friday, January 1, today, nothing yet'), 'The page follows today'); assert.deepEqual(moving(), []);

  // Several new stitches at once (a restore) stay still.
  assert.equal(changedDay('loose,open', 'sewn,sewn'), null); assert.deepEqual(changedDay('loose,open', 'loose,star'), { at: 1, marks: ['open', 'star'] }); assert.deepEqual(changedDay('star,open', 'sewn,open').marks, ['star', 'sewn'], 'A star turns into a stitch');
  let moved = [];
  for (const at of [0, 1, 2, 3, 4]) moved = withChange(moved, { at, marks: ['loose', 'star'] });
  assert.deepEqual(moved.map(day => day.at), [1, 2, 3, 4], 'Never more than four days in motion'); assert.deepEqual(withChange(moved, null), []);
  assert.deepEqual(withChange([{ at: 1, marks: ['loose', 'star'] }], { at: 1, marks: ['star', 'sewn'] }), [{ at: 1, marks: ['loose', 'star', 'sewn'] }]);

  // One loose day left: its button stays and says that it is sewn, until the page is turned.
  today = '2026-12-22'; noSpendResource.put(marked = []); slots = new Map();
  ledgerResource.put(ledger(Array.from({ length: 21 }, (_, day) => expense(`2026-12-${String(day + 1).padStart(2, '0')}`)).filter(({ date }) => date !== '2026-12-19')));
  button('Add What You Missed on Saturday').props.onPress(); button('Spent Nothing That Day').props.onPress(); await settle(); await settle();
  assert(button('Saturday Is Recorded')); label('Close').props.onPress(); button('Saturday Is Recorded').props.onPress(); assert.equal(button('Spent Nothing That Day').props.selected, true);
  button('Spent Nothing That Day').props.onPress(); await settle(); await settle(); assert(button('Add What You Missed on Saturday'));
  // The approved drawing at 390 wide, one more row, and large text on a narrow phone.
  assert.equal(monthLayout(342, 1, 1, 31).height, 304); assert.deepEqual(monthLayout(342, 1, 1, 31).place(21), { x: 83, y: 190 }); assert.equal(monthLayout(342, 1, 6, 30).height, 356);
  const large = monthLayout(288, 2, 1, 31); assert(large.row > 52 && large.text === 24 && large.cell > 38 && large.markY - 16 > large.numberY - 12 - 3);
  // Turning pages with 10,000 records reads none of them again.
  let reads = 0; const many = Array.from({ length: 10000 }, (_, i) => { const record = expense(new Date(Date.UTC(2024, 0, 1 + i % 1000)).toISOString().slice(0, 10)); return { ...record, get date() { reads++; return record.date; } }; });
  slots = new Map(); ledgerResource.put(ledger(many)); look(); assert(reads >= 10000); reads = 0;
  for (let turn = 0; turn < 12; turn++) { label('Previous Month').props.onPress(); look(); } assert.equal(reads, 0);
  // Capiz: the same week as pearls. A recorded day is a full pearl, a missed or open one an empty ring.
  {
    const { WeekPearls } = loadScreen('src/components/week-pearls.tsx', native, load), marks = ['blank', 'sewn', 'star', 'loose', 'sewn', 'sewn', 'open'];
    for (const width of [252, 314]) {
      const week = all(draw({ type: WeekPearls, props: { width, accessibilityLabel: 'Last 7 days', days: marks.map((mark, i) => ({ label: i === 6 ? 'Today' : 'Mon', mark })) } }));
      const circles = week.filter(node => node.type === 'SvgCircle').map(node => node.props);
      assert.deepEqual(circles.map(({ fill }) => fill === 'none' ? 'ring' : 'pearl'), ['pearl', 'pearl', 'ring', 'pearl', 'pearl', 'ring']);
      assert.equal(circles.at(-1).stroke, theme.colors.accent, 'Today stands out'); assert(circles.every(({ r }) => 2 * r < width / 7), 'The pearls never touch');
      assert.equal(week.filter(node => node.props.fill === theme.colors.tagIcon).length, 1, 'One star'); assert.equal(week[0].props.accessibilityLabel, 'Last 7 days');
      assert.equal(week.filter(node => node.type === 'Text').length, 7);
    }
  }
  console.log('Thread screen checks passed.');
})().catch(error => { console.error(error); process.exit(1); });
