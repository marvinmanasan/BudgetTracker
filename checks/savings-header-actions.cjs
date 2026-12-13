// Savings goal actions (docs/changes.md, 2026-12-08 follow-up):
// header trash button uses the same native confirmation as Edit Spending Limit,
// and each goal card has its own Edit button.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const { createLoader } = require('./load-typescript.cjs');
const load = createLoader();
let slots = [], cursor = 0, routes = [], reloads = 0, alerts = [], deletions = [], fail = false, saveError = '';
let state = { loading: false, error: '', data: { goals: [{ id: 'main', title: 'Trip', targetCentavos: 100000 }], contributions: [{ id: 'a', goalId: 'main', amountCentavos: 25025, date: '2026-11-28', note: '' }] } };
const jsx = { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) };
const mocks = {
  react: { useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial; return [slots[i], next => { slots[i] = next; }]; } },
  'react/jsx-runtime': jsx, 'react-native': { Text: 'Text', View: 'View', Pressable: 'Pressable', Alert: { alert: (...args) => alerts.push(args) } },
  'expo-symbols': { SymbolView: 'Icon' }, '../components/bulsa-symbol': { BulsaSymbol: 'Icon' },
  'expo-router': { useLocalSearchParams: () => ({}), useRouter: () => ({ push: route => routes.push(route), setParams() {} }) },
  '../hooks/use-bulsa-theme': { useBulsaTheme: () => ({ colors: {} }) },
  '../hooks/use-savings': { useSavings: () => ({ ...state, reload: () => reloads++ }) },
  '../hooks/use-ledger': { useSaveAction: () => ({ busy: false, error: saveError, run: async work => { try { await work(); return true; } catch (cause) { saveError = cause.message; return false; } } }) },
  '../storage/savings': { deleteSavingsGoal: async (...args) => { if (fail) throw Error('Deletion failed'); deletions.push(args); } },
  '../components/bulsa-form': { BackButton: 'Back', ReadState: 'ReadState', useUI: () => ({}) },
  '../components/bulsa-screen': { BulsaScreen: 'Screen' }, '../components/bulsa-button': { BulsaButton: 'Button' },
  '../components/header-delete-button': { HeaderDeleteButton: 'DeleteButton' }, '../components/savings-progress': { SavingsProgress: 'SavingsProgress' },
  '../components/savings-deadline': { SavingsDeadline: 'Deadline' }, '../components/savings-correction-popup': { SavingsCorrectionPopup: 'Correction' },
  '../lib/savings-summary': load('src/lib/savings-summary.ts'), '../lib/validation': { localDate: () => '2026-12-10' },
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
  edit(tree).props.onPress();
  assert.deepEqual(routes.pop(), { pathname: '/savings-goal', params: { goalId: 'main' } }, 'Card Edit opens the goal editor');

  trash(tree).props.onPress();
  assert.equal(deletions.length, 0, 'Opening the confirmation writes nothing');
  const [title, message, buttons] = alerts.pop();
  assert.equal(title, 'Delete savings goal?');
  assert.match(message, /Trip and its 1 savings record/);
  assert.match(message, /wallet balances.*stay the same/i);
  assert.deepEqual(buttons.map(b => [b.text, b.style]), [['Keep goal', 'cancel'], ['Delete goal', 'destructive']]);

  const approved = state.data.goals[0];
  state = { ...state, data: { ...state.data, goals: [{ ...approved, title: 'Changed later' }] } };
  await buttons[1].onPress();
  assert.deepEqual(deletions[0], [approved, state.data.contributions], 'Deletes exactly the goal and records the dialog described');
  assert.equal(reloads, 1);

  state = { ...state, data: { goals: [approved], contributions: [] } };
  trash(render()).props.onPress();
  assert.match(alerts.pop()[1], /deletes Trip\. Your/, 'No-record wording');
  fail = true; trash(render()).props.onPress(); await alerts.pop()[2][1].onPress();
  assert.equal(reloads, 1, 'A failed delete does not reload as success');
  assert(nodes(render()).some(n => n.type === 'Text' && n.props.children === 'Deletion failed'), 'Failed delete is shown on screen');
  fail = false; saveError = '';

  for (const patch of [{ loading: true }, { error: 'Read failed' }, { data: { goals: [], contributions: [] } }, { data: { goals: [{ id: 'main', targetCentavos: 0 }], contributions: [] } }]) {
    const previous = state; state = { ...state, ...patch }; slots = [];
    const t = render();
    assert(!trash(t) && !edit(t), 'Unsafe/empty state has no goal actions'); state = previous;
  }
  console.log('Savings goal actions passed: shared trash button, native confirmation, snapshot delete, failure message, card Edit route and unavailable-state guards.');
})().catch(e => { console.error(e); process.exitCode = 1; });
