// Savings goal actions (docs/changes.md, 2026-12-08 follow-up):
// header trash button opens the shared ConfirmPopup (Delete Goal / Keep Goal), like the other deletes,
// and each goal has its own Edit button. Also the alkansya, the chips, the ipon card and finished goals.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const { createLoader } = require('./load-typescript.cjs');
const load = createLoader();
let slots = [], cursor = 0, routes = [], taps = [], deletions = [], params = {}, tapError = null, shown = [], fail = false, saveError = '';
let state = { loading: false, error: '', data: { goals: [{ id: 'main', title: 'Trip', targetCentavos: 100000 }], contributions: [{ id: 'a', goalId: 'main', amountCentavos: 25025, date: '2026-11-28', note: '' }] } };
const jsx = { jsx: (type,props)=>type?.standIn?type(props):({type,props}), jsxs: (type,props)=>type?.standIn?type(props):({type,props}) };
const mocks = {
  '../constants/raised': require('./load-typescript.cjs').createLoader()('src/constants/raised.ts'), '../constants/shape': require('./load-typescript.cjs').createLoader()('src/constants/shape.ts'),
 '../services/feedback':{withInteractionSound:action=>action},
  react: { useEffect() {}, useMemo: work => work(), useRef: current => ({ current }), useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial; return [slots[i], next => { slots[i] = typeof next === 'function' ? next(slots[i]) : next; }]; } },
  '../components/screen-top': {ScreenTop:Object.assign(p=>({type:'Top',props:{disabled:p.disabled,children:[{type:'Back',props:{onPress:p.onBack,disabled:p.disabled,title:p.backLabel}},{type:'Text',props:{children:p.title}},p.children]}}),{standIn:true})},
  'react/jsx-runtime': jsx, 'react-native': { Text: 'Text', View: 'View', Pressable: 'Pressable' },
  'expo-symbols': { SymbolView: 'Icon' }, '../components/bulsa-symbol': { BulsaSymbol: 'Icon' },
  'expo-router': { useLocalSearchParams: () => params },
  '../hooks/use-safe-router': { useSafeRouter: () => ({ push: route => routes.push(route), setParams(next) { params = next; } }) },
  '../components/confirm-popup': { ConfirmPopup: 'ConfirmPopup' },
  '../hooks/use-bulsa-theme': { useBulsaTheme: () => ({ colors: {}, dark: false }) ,useBulsaLook:() => ({ colors: {}, dark: false }) },
  '../hooks/use-savings': { savingsResource: 'savings', useSavings: () => ({ ...state, reload() {} }) },
  '../hooks/daily-store': { showSaved: (...args) => shown.push(args) }, '../hooks/use-responsive': { useResponsive: () => ({ contentWidth: 342, fontScale: 1 }) },
  '../hooks/savings-undo': {
    useSavingsTaps: () => ({ busy: false, error: tapError }), clearSavingsError() { tapError = null; }, startIponCard: async (...args) => taps.push(['start', ...args]),
    dropCoin: async (goal, amount, accepted) => { accepted?.(); taps.push(['coin', goal.id, amount]); }, punchWeek: async (...args) => taps.push(['punch', ...args]),
    breakOpen: async id => { taps.push(['break', id]); return true; }, openAgain: async id => taps.push(['open', id]),
  },
  '../hooks/use-ledger': { useSaveAction: () => ({ busy: false, error: saveError, clearError: () => { saveError = ''; }, run: async work => { try { await work(); return true; } catch (cause) { saveError = cause.message; return false; } } }) },
  '../storage/savings': { deleteSavingsGoalWithState: async (...args) => { if (fail) throw Error('Deletion failed'); deletions.push(args); return 'after delete'; } },
  '../components/bulsa-form': { BackButton: 'Back', ReadState: 'ReadState', useUI: () => ({}) },
  '../components/bulsa-screen': { BulsaScreen: 'Screen' }, '../components/bulsa-button': { BulsaButton: 'Button' },
  '../components/header-delete-button': { HeaderDeleteButton: 'DeleteButton' }, '../components/savings-history': { SavingsHistory: 'History' }, '../components/ipon-card': { IponCard: 'Ipon' },
  '../components/alkansya': { ALKANSYA: { width: 130, height: 320 }, Alkansya: 'Alkansya', MiniAlkansya: 'Mini', BrokenAlkansya: 'BrokenMini' }, '../components/alkansya-amount': { AlkansyaAmount: 'Amount' }, '../components/alkansya-coins': { AlkansyaCoins: 'Coins' },
  '../lib/alkansya': load('src/lib/alkansya.ts'), '../lib/savings-screen': load('src/lib/savings-screen.ts'),
  '../components/savings-deadline': { SavingsDeadline: 'Deadline' }, '../components/savings-correction-popup': { SavingsCorrectionPopup: 'Correction' },
  '../lib/savings-summary': load('src/lib/savings-summary.ts'), '../hooks/use-current-date': { useCurrentDate: () => '2026-12-10' },
  '../components/bulsa-ui': { Chip: 'Chip', Icons: {} }, '../components/monthly-limit-notice': { SoftButton: 'SoftButton' }, '../components/motion-views': { SelectionFade: 'SelectionFade' }, '../lib/money': load('src/lib/money.ts'), '../lib/responsive': load('src/lib/responsive.ts'), '../lib/display-date': load('src/lib/display-date.ts'),
};
const mod = { exports: {} };
vm.runInThisContext('(function(require,module,exports){' + ts.transpileModule(fs.readFileSync('src/app/savings.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText + '})')(name => { assert(name in mocks, `Missing mock ${name}`); return mocks[name]; }, mod, mod.exports);
const nodes = tree => Array.isArray(tree) ? tree.flatMap(nodes) : tree && typeof tree === 'object' ? [tree, ...nodes(tree.props?.header), ...nodes(tree.props?.children), ...nodes(tree.props?.footer)] : [];
const render = () => { cursor = 0; return mod.exports.default(); };
const trash = tree => nodes(tree.props.header).find(n => n.type === 'DeleteButton');
const edit = tree => nodes(tree).find(n => n.props?.accessibilityLabel === 'Edit Savings Goal');
(async () => {
  let tree = render();
  assert(trash(tree), 'Delete uses the shared header trash button, like Edit Spending Limit');
  assert.equal(trash(tree).props.accessibilityLabel, 'Delete Savings Goal');
  assert(!nodes(tree.props.header).some(n => n.props?.accessibilityLabel === 'Manage Savings Goal'), 'The Manage Goal menu is gone');
  assert(!nodes(tree).some(n => n.type === 'Button' && /Savings Goal$/.test(n.props.title)), 'No large edit/delete goal buttons');
  const of = (type, from = render()) => nodes(from).find(n => n.type === type), button = (title, from = render()) => nodes(from).find(n => n.type === 'Button' && n.props.title === title);
  const says = text => nodes(render()).some(n => n.type === 'Text' && [n.props.children].flat().join('').includes(text));
  assert.equal(of('Alkansya').props.level, 0.25025); assert.equal(of('Alkansya').props.valueText, '₱250.25 saved of ₱1,000', 'The bamboo says what it holds');
  assert.equal(of('Amount').props.savedCentavos, 25025);
  assert(!nodes(tree).some(n => n.props?.accessibilityRole === 'radiogroup'), 'One goal needs no chips');
  assert.equal(tree.props.footer, undefined, 'Coins come first, so nothing is pinned'); assert(says('Savings don’t move wallet money.'));
  nodes(render()).find(n => n.type === 'Chip' && n.props.accessibilityLabel === 'Create a goal').props.onPress(); assert.equal(routes.pop(), '/savings-goal', 'New Goal opens the goal form');
  button('Record Savings').props.onPress(); assert.deepEqual(routes.pop(), { pathname: '/record-savings', params: { goalId: 'main' } }, 'Other amounts, dates and notes');
  of('History').props.onEdit(state.data.contributions[0]);
  assert.deepEqual([of('Correction').props.record, of('Correction').props.mode], [state.data.contributions[0], 'edit'], 'History edit opens the correction popup');
  of('History').props.onDelete(state.data.contributions[0]); assert.equal(of('Correction').props.mode, 'delete', 'History delete opens the delete confirmation');
  slots = [];

  // A coin falls and saves; the goal on screen stays although another one gets newer records.
  assert.deepEqual(of('Coins').props.coins, load('src/lib/alkansya.ts').alkansyaCoins(100000, 25025)); assert.equal(of('Coins').props.left, 74975);
  of('Coins').props.onDrop(10000); assert.deepEqual(taps.pop(), ['coin', 'main', 10000]); assert.equal(of('Alkansya').props.drops, 1);
  tapError = { goalId: 'main', text: 'Could not save.' }; assert(says('Could not save.')); tapError = null;
  edit(tree).props.onPress();
  assert.deepEqual(routes.pop(), { pathname: '/savings-goal', params: { goalId: 'main' } }, 'Card Edit opens the goal editor');

  const confirmPopup = () => nodes(render()).find(n => n.type === 'ConfirmPopup');
  const tick = () => new Promise(resolve => setImmediate(resolve));
  trash(tree).props.onPress();
  assert.equal(deletions.length, 0, 'Opening the confirmation writes nothing');
  let popup = confirmPopup();
  assert.equal(popup.props.title, 'Delete savings goal?');
  assert.match(popup.props.message, /Trip and its 1 savings record/);
  assert.match(popup.props.message, /wallet balances.*stay the same/i);
  assert.deepEqual([popup.props.confirmLabel, popup.props.keepLabel], ['Delete Goal', 'Keep Goal'], 'One confirmation style: Delete Goal / Keep Goal');
  popup.props.onKeep(); assert(!confirmPopup(), 'Keep Goal closes the popup'); assert.equal(deletions.length, 0, 'Keep Goal deletes nothing');

  trash(render()).props.onPress();
  const approved = state.data.goals[0];
  state = { ...state, data: { ...state.data, goals: [{ ...approved, title: 'Changed later' }] } };
  confirmPopup().props.onConfirm(); await tick();
  assert.deepEqual(deletions[0], [approved, state.data.contributions], 'Deletes exactly the goal and records the popup described');
  assert.deepEqual(shown, [['savings', 'after delete']], 'The goals that are left show at once');
  assert(!confirmPopup(), 'A finished delete closes the popup');

  state = { ...state, data: { goals: [approved], contributions: [] } };
  trash(render()).props.onPress();
  assert.match(confirmPopup().props.message, /deletes Trip\. Your/, 'No-record wording');
  fail = true; confirmPopup().props.onConfirm(); await tick();
  assert.equal(shown.length, 1, 'A failed delete does not show as success');
  assert.equal(confirmPopup().props.error, 'Deletion failed', 'A failed delete keeps the popup open with the reason');
  confirmPopup().props.onKeep();
  assert(nodes(render()).some(n => n.type === 'Text' && n.props.children === 'Deletion failed'), 'Failed delete is shown on screen');
  fail = false; saveError = '';

  for (const patch of [{ loading: true }, { error: 'Read failed' }, { data: { goals: [], contributions: [] } }, { data: { goals: [{ id: 'main', targetCentavos: 0 }], contributions: [] } }]) {
    const previous = state; state = { ...state, ...patch }; slots = [];
    const t = render();
    assert(!trash(t) && !edit(t), 'Unsafe/empty state has no goal actions'); state = previous;
  }
  // Full, broken, opened again.
  const goal = { id: 'main', title: 'Trip', targetCentavos: 100000 }, record = (goalId, amountCentavos, date, week) => ({ id: goalId + date, goalId, amountCentavos, date, note: '', ...(week ? { week } : {}) });
  const show = (goals, contributions, next = {}) => { state = { loading: false, error: '', data: { goals, contributions } }; slots = []; params = next; };
  show([goal], [record('main', 100000, '2026-12-01')]);
  assert(!of('Coins'), 'A full alkansya takes no more coins'); assert(says('Goal reached')); button('Break It Open').props.onPress(); await tick();
  assert.deepEqual(taps.pop(), ['break', 'main']);
  state = { ...state, data: { ...state.data, goals: [{ ...goal, brokenOn: '2026-12-10' }] } }; render();
  assert.deepEqual([of('Alkansya').props.broken, of('Alkansya').props.playBreak], [true, true]); assert(says('You did it. Record where it goes.')); assert(says('Finished') && says('₱1,000 saved, opened today'));
  button('Start a New One').props.onPress(); assert.equal(routes.pop(), '/savings-goal');
  assert.equal(of('History').props.records.length, 1, 'All records stay'); assert.equal(of('History').props.onEdit, undefined); assert.equal(of('History').props.onDelete, undefined); assert(!button('Record Savings'));
  button('Open It Again').props.onPress(); assert.deepEqual(taps.pop(), ['open', 'main']); assert(says('Open it again to change its records.'));

  // Chips: open goals only, the one asked for is selected, else the one with the newest record.
  const other = { id: 'other', title: 'Phone', targetCentavos: 200000 }, done = { id: 'done', title: 'Gifts', targetCentavos: 100, brokenOn: '2026-11-02' }, ipon = { id: 'ipon', title: '52-week ipon', targetCentavos: 6890000, kind: 'ipon' };
  const records = [record('ipon', 5000, '2026-12-09', 1), record('main', 100, '2026-12-01'), record('other', 100000, '2026-12-05'), record('done', 100, '2026-11-01')];
  show([done, ipon, goal, other], records);
  const chips = () => nodes(render()).filter(n => n.props?.accessibilityRole === 'radio');
  assert.deepEqual(chips().map(n => [n.props.accessibilityLabel.split(',')[0], n.props.accessibilityState.checked]), [['Trip', false], ['Phone', true]]);
  chips()[0].props.onPress(); assert.equal(params.goalId, 'main'); assert(chips()[0].props.accessibilityState.checked);
  assert.deepEqual(nodes(render()).filter(n => n.type === 'SelectionFade').map(n => n.props.visible), [true, false], 'The outline fades from one goal to the other');
  assert.equal(of('History').props.title, 'Trip', 'With more goals on screen, the records name theirs');
  nodes(render()).find(n => n.props?.accessibilityLabel === 'Create a goal').props.onPress(); assert.equal(routes.pop(), '/savings-goal');
  nodes(render()).find(n => n.props?.accessibilityLabel === 'Gifts, ₱1 saved, opened Nov 2').props.onPress(); assert.equal(params.goalId, 'done'); assert(of('Alkansya').props.broken && !of('Alkansya').props.playBreak, 'An old broken goal lies still');

  // The ipon: punched on its card, records on request, never coins or a typed amount.
  show([goal, ipon], records.slice(0, 2)); assert.equal(of('Ipon').props.card.nextWeek, 2); assert.equal(of('Alkansya').props.valueText, '₱1 saved of ₱1,000');
  of('Ipon').props.onPunch(2, 10000); assert.deepEqual(taps.pop(), ['punch', 'ipon', 2, 10000]);
  of('SoftButton').props.onPress(); assert.equal(params.goalId, 'ipon', 'See 52-week ipon Records');
  assert.equal(nodes(render()).filter(n => n.type === 'Ipon').length, 1); assert(!of('Coins') && !of('Alkansya') && !button('Record Savings')); assert.equal(of('History').props.records[0].week, 1);
  show([goal, ipon], [...Array.from({ length: 52 }, (_, at) => ({ ...record('ipon', 5000 * (at + 1), '2026-12-01', at + 1), id: `w${at}` }))]);
  assert.equal(of('Ipon').props.card.state, 'finished'); of('Ipon').props.onBreak(); await tick(); assert.deepEqual(taps.pop(), ['break', 'ipon']); assert.equal(params.goalId, 'ipon', 'The broken ipon shows at the top');

  // Broken open beside other goals: it keeps its place among the chips until another one is chosen.
  show([goal, other], [record('main', 100000, '2026-12-01')], { goalId: 'main' }); button('Break It Open').props.onPress(); await tick(); taps.pop();
  state = { ...state, data: { ...state.data, goals: [{ ...goal, brokenOn: '2026-12-10' }, other] } };
  assert(says('It is in Finished now.')); assert.deepEqual(chips().map(n => n.props.accessibilityLabel), ['Trip, Finished', 'Phone, 0% full']);

  // Nothing open: a first alkansya and the ipon can start.
  show([done], [record('done', 100, '2026-11-01')]); assert(says('Start an alkansya')); button('Set Savings Goal').props.onPress(); assert.equal(routes.pop(), '/savings-goal');
  assert.equal(of('Ipon').props.card, null); of('Ipon').props.onStart('same', 2000); assert.deepEqual(taps.pop(), ['start', 'same', 2000]);

  // An ipon without an amount: coins or a typed amount, and no target anywhere.
  const free = { id: 'free', title: '52-week ipon', targetCentavos: 1, kind: 'ipon', plan: 'any', startedOn: '2026-12-09' };
  show([free], [record('free', 5000, '2026-12-09')], { goalId: 'free' }); assert.equal(of('Ipon').props.card.weekly.streak, 1); assert.equal(of('History').props.startedOn, '2026-12-09');
  of('Ipon').props.onSave(2000); assert.deepEqual(taps.pop(), ['coin', 'free', 2000]); of('Ipon').props.onOther(); assert.deepEqual(routes.pop(), { pathname: '/record-savings', params: { goalId: 'free' } });
  show([{ ...free, brokenOn: '2026-12-10' }], [record('free', 5000, '2026-12-09')], { goalId: 'free' }); assert.equal(of('Alkansya').props.valueText, '₱50 saved'); assert(says('saved in 52 weeks') && !says('₱0.01') && !says('above target'));
  console.log('Savings goal actions passed: shared trash button, Delete Goal / Keep Goal popup, snapshot delete, failure message, card Edit route and unavailable-state guards.');
})().catch(e => { console.error(e); process.exitCode = 1; });
