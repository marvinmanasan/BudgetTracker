// Savings goal actions (docs/changes.md, 2026-12-08 follow-up):
// header trash button opens the shared ConfirmPopup (Delete Goal / Keep Goal), like the other deletes,
// and each goal card has its own Edit button.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const { createLoader } = require('./load-typescript.cjs');
const load = createLoader();
let slots = [], cursor = 0, routes = [], reloads = 0, deletions = [], fail = false, saveError = '';
let state = { loading: false, error: '', data: { goals: [{ id: 'main', title: 'Trip', targetCentavos: 100000 }], contributions: [{ id: 'a', goalId: 'main', amountCentavos: 25025, date: '2026-11-28', note: '' }] } };
const jsx = { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) };
const mocks = {
 '../services/feedback':{withInteractionSound:action=>action},
  react: { useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial; return [slots[i], next => { slots[i] = next; }]; } },
  'react/jsx-runtime': jsx, 'react-native': { Text: 'Text', View: 'View', Pressable: 'Pressable' },
  'expo-symbols': { SymbolView: 'Icon' }, '../components/bulsa-symbol': { BulsaSymbol: 'Icon' },
  'expo-router': { useLocalSearchParams: () => ({}) },
  '../hooks/use-safe-router': { useSafeRouter: () => ({ push: route => routes.push(route), setParams() {} }) },
  '../components/confirm-popup': { ConfirmPopup: 'ConfirmPopup' },
  '../hooks/use-bulsa-theme': { useBulsaTheme: () => ({ colors: {} }) },
  '../hooks/use-savings': { useSavings: () => ({ ...state, reload: () => reloads++ }) },
  '../hooks/use-ledger': { useSaveAction: () => ({ busy: false, error: saveError, clearError: () => { saveError = ''; }, run: async work => { try { await work(); return true; } catch (cause) { saveError = cause.message; return false; } } }) },
  '../storage/savings': { deleteSavingsGoal: async (...args) => { if (fail) throw Error('Deletion failed'); deletions.push(args); } },
  '../components/bulsa-form': { BackButton: 'Back', ReadState: 'ReadState', useUI: () => ({}) },
  '../components/bulsa-screen': { BulsaScreen: 'Screen' }, '../components/bulsa-button': { BulsaButton: 'Button' },
  '../components/header-delete-button': { HeaderDeleteButton: 'DeleteButton' }, '../components/savings-progress': { SavingsProgress: 'SavingsProgress' },
  '../components/savings-deadline': { SavingsDeadline: 'Deadline' }, '../components/savings-correction-popup': { SavingsCorrectionPopup: 'Correction' },
  '../lib/savings-summary': load('src/lib/savings-summary.ts'), '../hooks/use-current-date': { useCurrentDate: () => '2026-12-10' },
  '../components/bulsa-ui': { Chip: 'Chip', Icons: {} }, '../components/monthly-limit-notice': { SoftButton: 'SoftButton' }, '../lib/money': load('src/lib/money.ts'), '../lib/display-date': load('src/lib/display-date.ts'),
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
  assert.equal(nodes(tree).find(n => n.type === 'SavingsProgress').props.savedCentavos, 25025, 'Goal card uses the shared, accessible savings bar');

  assert(nodes(tree).some(n => n.type === 'Chip' && n.props.label === 'Trip' && n.props.selected), 'The goal has a selected chip');
  nodes(tree).find(n => n.type === 'Chip' && n.props.kind === 'add').props.onPress();
  assert.equal(routes.pop(), '/savings-goal', 'New goal chip opens the goal form');
  nodes(tree).find(n => n.type === 'Button' && n.props.title === 'Record Savings').props.onPress();
  assert.deepEqual(routes.pop(), { pathname: '/record-savings', params: { goalId: 'main' } }, 'Record Savings is the footer action');
  nodes(tree).find(n => n.props?.accessibilityLabel === 'Edit Nov 28 savings').props.onPress();
  assert.deepEqual(slots[0], { record: state.data.contributions[0], mode: 'edit' }, 'History edit opens the correction popup');
  nodes(tree).find(n => n.props?.accessibilityLabel === 'Delete Nov 28 savings').props.onPress();
  assert.equal(slots[0].mode, 'delete', 'History delete opens the delete confirmation');
  assert.equal(render().props.footer.props.title, 'Record Savings');
  assert(nodes(render()).some(n => n.type === 'Correction' && n.props.mode === 'delete'));
  slots = [];
  for (const label of ['Edit Nov 28 savings', 'Delete Nov 28 savings']) {
    const { minWidth, minHeight } = nodes(tree).find(n => n.props?.accessibilityLabel === label).props.style({ pressed: false });
    assert(minWidth >= 48 && minHeight >= 48, `${label} keeps a 48 dp target`);
  }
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
  assert.equal(reloads, 1);
  assert(!confirmPopup(), 'A finished delete closes the popup');

  state = { ...state, data: { goals: [approved], contributions: [] } };
  trash(render()).props.onPress();
  assert.match(confirmPopup().props.message, /deletes Trip\. Your/, 'No-record wording');
  fail = true; confirmPopup().props.onConfirm(); await tick();
  assert.equal(reloads, 1, 'A failed delete does not reload as success');
  assert.equal(confirmPopup().props.error, 'Deletion failed', 'A failed delete keeps the popup open with the reason');
  confirmPopup().props.onKeep();
  assert(nodes(render()).some(n => n.type === 'Text' && n.props.children === 'Deletion failed'), 'Failed delete is shown on screen');
  fail = false; saveError = '';

  for (const patch of [{ loading: true }, { error: 'Read failed' }, { data: { goals: [], contributions: [] } }, { data: { goals: [{ id: 'main', targetCentavos: 0 }], contributions: [] } }]) {
    const previous = state; state = { ...state, ...patch }; slots = [];
    const t = render();
    assert(!trash(t) && !edit(t), 'Unsafe/empty state has no goal actions'); state = previous;
  }
  console.log('Savings goal actions passed: shared trash button, Delete Goal / Keep Goal popup, snapshot delete, failure message, card Edit route and unavailable-state guards.');
})().catch(e => { console.error(e); process.exitCode = 1; });
