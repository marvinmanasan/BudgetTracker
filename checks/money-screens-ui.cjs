// Money and Activity screens: huge typed amounts never crash a live preview, a failed reminder
// snooze says so, dates follow midnight and the new year, and Activity redraws only the rows
// that changed. Native layout is not covered.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), ts = require('typescript');
const load = require('./load-typescript.cjs').createLoader();
const { deriveBalances } = load('src/lib/ledger.ts');

// Hooks that remember their dependencies, as React does, so unchanged props keep their identity.
let slots = [], cursor = 0;
const remember = (make, deps) => { const i = cursor++, old = slots[i]; if (old && deps.every((v, j) => Object.is(v, old.deps[j]))) return old.value; const value = make(); slots[i] = { deps, value }; return value; };
let typedAhead = null; // The list's search text while React still has urgent work.
const react = {
  createContext(value) { const context = { value }; context.Provider = props => { context.value = props.value; return props.children; }; return context; }, useContext: context => context.value,
  memo: component => component, useEffect() {}, useRef: current => remember(() => ({ current }), []),
  useMemo: remember, useCallback: (fn, deps) => remember(() => fn, deps),
  useDeferredValue: value => typedAhead ?? value,
  useState(initial) {
    const i = cursor++;
    if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial;
    const set = remember(() => next => { slots[i] = typeof next === 'function' ? next(slots[i]) : next; }, []);
    return [slots[i], set];
  },
};
const named = extra => new Proxy(extra ?? {}, { get: (target, key) => key in target ? target[key] : String(key) });
const icons = new Proxy({}, { get: (_, key) => ({ android: String(key) }) });
let today = '2026-12-31', ledger, saves = [], saveWorks = true;
const params = {}, colors = new Proxy({}, { get: (_, key) => String(key) });
const router = { push() {}, back() {}, canGoBack: () => true }, symbolFor = () => ({ android: 'tag' });
const undo = { busy: false, record: null, error: '', snapshot: () => ({ busy: false, record: null }) };
const jsx = (type, props, key) => ({ type, props, key });
const mocks = {
  react, 'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' },
  'react-native': named({ Platform: { OS: 'android' }, StyleSheet: { create: styles => styles }, BackHandler: { addEventListener: () => ({ remove() {} }) }, useWindowDimensions: () => ({ width: 390, height: 844, fontScale: 1 }) }),
  'react-native-reanimated': { useReducedMotion: () => false }, 'react-native-safe-area-context': { useSafeAreaInsets: () => ({ bottom: 0 }) },
  'expo-router': { useFocusEffect() {}, useRouter: () => router, useCanGoBack: () => true, useLocalSearchParams: () => params, useNavigation: () => ({ setParams() {} }) },
  'services/feedback': { withInteractionSound: action => action, interactionSound() {}, typingSound() {}, feedback() {} },
  'hooks/use-bulsa-theme': { useBulsaTheme: () => ({ colors, preferences: {}, saving: false, save: async patch => { saves.push(patch); return saveWorks; } }) ,useBulsaLook:() => ({ colors, preferences: {}, saving: false, save: async patch => { saves.push(patch); return saveWorks; } }) },
  'hooks/use-current-date': { useCurrentDate: () => today },
  'hooks/use-responsive': { useResponsive: () => ({ width: 390, fontScale: 1, compact: false, screenPadding: 24, contentWidth: 342 }) },
  'hooks/use-safe-router': { useSafeRouter: () => router }, 'hooks/use-discard-guard': { useDiscardGuard: () => ({ discardPopup: null, allowLeave() {} }) },
  'hooks/use-category-icons': { useCategoryIcons: () => ({ symbolFor }) }, 'hooks/use-transaction-undo': { useTransactionUndo: () => undo },
  'hooks/use-ledger': { useLedger: () => ({ data: ledger, balances: deriveBalances(ledger), loading: false, error: '', staleError: '', reload() {} }), useSaveAction: () => ({ busy: false, error: '', clearError() {}, run: async work => { await work(); return true; } }) },
  'components/bulsa-ui': named({ Icons: icons, walletIcon: () => ({}), walletIdIcon: () => ({}), friendlyDate: value => value }),
  'components/bulsa-form': named({ useUI: () => ({}) }),
  'components/overview-parts': named({ cardLook: () => ({}) }),
  'components/activity-filters': named({ RECORD_TYPES: [], ADJUSTMENT_ICON: {} }),
};
function screen(file, overrides = {}) {
  const compiled = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  const get = name => {
    if (name in mocks) return mocks[name];
    const target = name.startsWith('@/') ? name.slice(2) : path.posix.relative('src', path.posix.join(path.posix.dirname(file), name));
    if (target in overrides) return overrides[target];
    if (target in mocks) return mocks[target];
    // The clock the old code read directly: it stays on the day the screen was drawn.
    if (target === 'lib/validation') return { ...load('src/lib/validation.ts'), localDate: () => '2026-12-31' };
    if (target.startsWith('lib/')) return load(`src/${target}.ts`);
    return named();
  };
  vm.runInThisContext(`(function(require,module,exports){${compiled}\n})`, { filename: file })(get, module, module.exports);
  return module.exports;
}
const nodes = tree => Array.isArray(tree) ? tree.flatMap(nodes) : tree && typeof tree === 'object' ? [tree, ...(tree.type?.name === 'SearchField' ? nodes(tree.type(tree.props)) : []), ...nodes(tree.props?.children), ...nodes(tree.props?.footer), ...nodes(tree.props?.ListHeaderComponent)] : [];
const text = tree => Array.isArray(tree) ? tree.map(text).join('') : tree && typeof tree === 'object' ? text(tree.props?.children) : typeof tree === 'string' || typeof tree === 'number' ? String(tree) : '';
const mount = (component, props) => { slots = []; const draw = () => { cursor = 0; return component(props); }; draw(); return draw; };
const find = (tree, type, match = () => true) => nodes(tree).find(node => node.type === type && match(node.props));
const opening = (walletId, deltaCentavos) => ({ id: `open-${walletId}`, walletId, kind: 'opening', deltaCentavos, date: '2026-12-01', reason: 'Starting balance', targetCentavos: null });
const wallets = [{ id: 'cash', name: 'Cash', included: true, hidden: false }, { id: 'bank', name: 'Bank', included: false, hidden: false }];
const HUGE = '90071992547409.91'; // The largest amount a field accepts.

(async () => {
  // 0. A delete reaches every screen at once. The closing record screen keeps what it showed.
  {
    ledger = { wallets, transactions: [{ id: 'gone', type: 'expense', amountCentavos: 100, category: 'Food', date: '2026-12-31', paymentMethod: 'Cash', walletId: 'cash' }], transfers: [], changes: [opening('cash', 5000)] };
    const full = ledger; let deletes = false;
    params.record = 'transaction-gone';
    const removing = { useTransactionUndo: () => ({ ...undo, remove: async () => { if (deletes) ledger = { ...ledger, transactions: [] }; return deletes; } }) };
    const saving = { ...mocks['hooks/use-ledger'], useSaveAction: () => ({ busy: false, error: '', clearError() {}, run: work => work() }) };
    const kept = [mocks['hooks/use-transaction-undo'], mocks['hooks/use-ledger']];
    [mocks['hooks/use-transaction-undo'], mocks['hooks/use-ledger']] = [removing, saving];
    const draw = mount(screen('src/app/activity-record.tsx').default);
    [mocks['hooks/use-transaction-undo'], mocks['hooks/use-ledger']] = kept;
    const press = async title => { const node = nodes(draw()).filter(item => item.props?.title === title).at(-1); assert(node, title); node.props.onPress(); await new Promise(resolve => setImmediate(resolve)); };
    await press('Delete'); assert(find(draw(), 'MoneyReview'), 'The delete is previewed');
    await press('Delete Record');
    ledger = { ...full, transactions: [] };
    assert.match(text(draw()), /Record not found/, 'After a failed delete the screen follows the latest records again');
    ledger = full; deletes = true; await press('Delete Record');
    assert.equal(ledger.transactions.length, 0);
    assert(find(draw(), 'MoneyReview'), 'The closing popup keeps its preview'); assert.doesNotMatch(text(draw()), /Record not found/);
    delete params.record;
  }

  // 1. Huge amounts: the live preview leaves the impossible figure out instead of crashing.
  ledger = { wallets, transactions: [], transfers: [], changes: [opening('cash', -100000), opening('bank', 500)] };
  let draw = mount(screen('src/app/transfer.tsx').default);
  find(draw(), 'AmountCard').props.onChangeText(HUGE);
  find(draw(), 'Chip', p => p.label === 'Transfer/Cash-out fee').props.onPress();
  const fee = () => find(draw(), 'TextInput', p => p.accessibilityLabel === 'Transfer/Cash-out fee');
  fee().props.onChangeText('15');
  assert.equal(find(draw(), 'AmountCard').props.footer, undefined, 'Transfer: no total is shown past the supported range');
  find(draw(), 'AmountCard').props.onChangeText('100');
  assert(text(find(draw(), 'AmountCard').props.footer).includes('₱115.00'), 'Transfer: a normal total still shows');

  params.wallet = 'cash';
  draw = mount(screen('src/app/adjust-balance.tsx').default);
  find(draw(), 'AmountCard').props.onChangeText(HUGE);
  assert.equal(find(draw(), 'AmountCard').props.footer, null, 'Adjust Balance: no difference is shown past the supported range');
  find(draw(), 'BulsaButton', p => p.title === 'Review Adjustment').props.onPress();
  assert.match(find(draw(), 'AmountCard').props.issue, /range/, 'Adjust Balance: Review says why');
  find(draw(), 'AmountCard').props.onChangeText('5');
  assert(text(find(draw(), 'AmountCard').props.footer).includes('₱1,005.00 more than recorded'));

  // An included wallet near the limit, offset by another, so the total itself is small.
  const near = Number.MAX_SAFE_INTEGER - 50;
  ledger = { wallets: wallets.map(wallet => ({ ...wallet, included: true })), transactions: [], transfers: [], changes: [opening('cash', near), opening('bank', -near)] };
  draw = mount(screen('src/app/edit-total-budget.tsx').default);
  find(draw(), 'AmountCard').props.onChangeText('10');
  find(draw(), 'Pressable', p => p.accessibilityLabel === 'Cash').props.onPress();
  assert(!find(draw(), 'ChangeAmounts'), 'Total Budget: no impossible new balance is shown');
  find(draw(), 'BulsaButton', p => p.title === 'Review Change').props.onPress();
  assert(nodes(draw()).some(node => /range/.test(node.props?.issue ?? '')), 'Total Budget: Review says why');

  // Android shows letters for an iPhone-only keyboard type, and decimal-pad has no minus sign.
  for (const file of ['adjust-balance', 'edit-total-budget', 'wallets/add', 'wallets/[id]']) {
    const source = fs.readFileSync(`src/app/${file}.tsx`, 'utf8');
    assert(!source.includes('numbers-and-punctuation') && /keyboardType=(?:"numeric"|\{mode === 'exact' \? 'numeric')/.test(source), `${file}: a balance opens numbers with a minus sign`);
  }

  // 2. A snooze that is not saved says so, and a later success clears it.
  draw = mount(screen('src/components/backup-reminder.tsx').BackupReminder, { records: 20, today: '2026-12-24' });
  const settle = () => new Promise(resolve => setImmediate(resolve));
  const snooze = async works => { saveWorks = works; find(draw(), 'BulsaButton', p => p.title === 'Remind Me in a Week').props.onPress(); await settle(); };
  await snooze(false);
  assert(text(draw()).includes('Could not save this. Try again.'), 'A failed snooze shows an error');
  await snooze(true);
  assert(!text(draw()).includes('Could not save'), 'A saved snooze shows no error');
  assert.deepEqual(saves.at(-1), { backupReminderAfter: '2026-12-31' });

  // 3. Bulsa stays open from December 31, 2026 into the new year.
  const record = (id, date, extra = {}) => ({ id, type: 'expense', amountCentavos: 100, category: 'Food', walletId: 'cash', date, paymentMethod: 'Cash', ...extra });
  ledger = { wallets, transfers: [], changes: [], transactions: [record('a', '2027-01-01'), record('b', '2026-12-31'), record('c', '2026-12-31', { category: 'Bills' })] };
  const { ActivityScreen } = screen('src/components/activity-screen.tsx');
  // The outer screen holds the search text. React skips the inner one while its props stay the same.
  let contentProps;
  const Activity = props => { const outer = ActivityScreen(props), content = outer.type(outer.props); contentProps = content.props; return content.type(content.props); };
  draw = mount(Activity, {});
  const labels = () => { const list = find(draw(), 'SectionList'); return list.props.sections.map(section => text(find(list.props.renderSectionHeader({ section }), 'Text'))); };
  assert.deepEqual(labels(), ['Jan 1, 2027', 'Today · Dec 31']);
  today = '2027-01-01';
  assert.deepEqual(labels(), ['Today · Jan 1', 'Dec 31, 2026'], 'Activity moves "Today" at midnight');
  let picked;
  const month = mount(screen('src/components/month-picker.tsx').MonthPicker, { value: '2026-12', compact: true, onChange: value => { picked = value; } });
  find(month(), 'Pressable', p => p.accessibilityLabel === 'Back to This Month').props.onPress();
  assert.equal(picked, '2027-01', '"This month" follows the calendar');
  const { friendlyDate, DateChip } = screen('src/components/bulsa-ui.tsx');
  assert.equal(friendlyDate('01-01-2027', today), 'Today');
  assert.equal(friendlyDate('02-10-2027', today), 'Feb 10');
  assert.equal(friendlyDate('12-31-2026', today), 'Dec 31, 2026', 'A date in another year shows its year');
  assert(find(DateChip({ label: 'Date', value: '12-31-2026', onChange() {} }), 'BudgetCalendar').props.label.endsWith('Dec 31, 2026'), 'An open form stops calling yesterday "Today"');

  const notice = screen('src/components/monthly-limit-notice.tsx', { 'hooks/use-monthly-limit': { useMonthlyLimit: month => ({ value: 1000, loading: false, error: '', reload() {}, resolvedMonth: month }) } });
  const card = month => text(mount(notice.MonthlyLimitNotice, { month, spent: 0, compact: true })());
  assert.match(card('2027-01'), /Monthly · January(?! 2027)/, 'Overview leaves out the year for a month of the new year');
  assert.match(card('2026-12'), /December 2026/, 'and shows it for last year');

  // 4. Activity redraws only what changed.
  draw = mount(Activity, {});
  const rows = () => { const list = find(draw(), 'SectionList').props; return new Map(list.sections.flatMap(section => section.data.map((item, index) => [item.key, list.renderItem({ item, index, section }).props]))); };
  const redrawn = (before, after) => [...after].filter(([key, props]) => !before.has(key) || Object.keys(props).some(name => !Object.is(props[name], before.get(key)[name]))).map(([key]) => key);
  let before = rows();
  before.get('transaction-a').onToggle('transaction-a');
  before = rows();
  before.get('transaction-b').onToggle('transaction-b');
  let after = rows();
  assert.deepEqual(redrawn(before, after), ['transaction-b'], 'Selecting a record redraws only its row');
  assert.equal(after.get('transaction-b').selected, true);
  // While letters are being typed the list keeps its sections and rows; then it follows.
  typedAhead = '';
  const sections = find(draw(), 'SectionList').props.sections;
  find(draw(), 'TextInput', p => p.accessibilityLabel === 'Search activity').props.onChangeText('Bills');
  assert.equal(find(draw(), 'TextInput', p => p.accessibilityLabel === 'Search activity').props.value, 'Bills', 'The field shows the letters at once');
  assert.equal(find(draw(), 'SectionList').props.sections, sections, 'A key press does not wait for filtering');
  assert.deepEqual(redrawn(after, rows()), [], 'A key press redraws no row');
  const shown = contentProps;
  find(draw(), 'TextInput', p => p.accessibilityLabel === 'Search activity').props.onChangeText('Bill'); draw();
  assert(Object.keys(shown).every(name => Object.is(shown[name], contentProps[name])), 'A key press gives the list screen nothing new, so only the field redraws');
  find(draw(), 'TextInput', p => p.accessibilityLabel === 'Search activity').props.onChangeText('Bills');
  typedAhead = null;
  assert.deepEqual([...rows().keys()], ['transaction-c'], 'The list then shows the matches');
  console.log('Money screen checks passed: huge amounts, snooze error, midnight and new year, and Activity redraws.');
})().catch(error => { console.error(error); process.exitCode = 1; });
