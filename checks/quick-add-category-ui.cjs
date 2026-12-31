// A quick add can get a new category on the spot, with the same window as Add Expense.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const load = require('./load-typescript.cjs').createLoader();
let slots = [], cursor = 0, custom = [], calls = [], fail = '';
const jsx = (type, props) => ({ type, props });
const mocks = {
  react: { useCallback: run => run, useRef(current) { const at = cursor++; return slots[at] ??= { current }; }, useState(first) { const at = cursor++; if (!(at in slots)) slots[at] = typeof first === 'function' ? first() : first; return [slots[at], next => { slots[at] = typeof next === 'function' ? next(slots[at]) : next; }]; } },
  'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' },
  'react-native': { StyleSheet: { create: styles => styles }, Text: 'Text', View: 'View' },
  './bottom-sheet': { SheetAmount: 'Amount', SheetField: 'Field', SheetTop: 'Top' }, './centered-popup': { CenteredPopup: 'Popup' }, './choice-chip-groups': { ChoiceChipGroups: 'Categories' },
  '../hooks/use-bulsa-theme': { useBulsaLook: () => ({ colors: load('src/constants/bulsa.ts').LightColors, dark: false }) },
  '../hooks/use-responsive': { useResponsive: () => ({ width: 411, fontScale: 1 }) },
  '../hooks/shared-data': { useSharedResource: () => ({ data: custom }) }, '../hooks/use-choices': { choicesResource: kind => kind },
  '../hooks/shared-store': { refreshAllSharedData: async () => { calls.push('refresh'); custom = [{ id: 'c', kind: 'expense', name: 'Badminton', icon: '🏸' }]; } },
  '../hooks/use-category-icons': { useCategoryIcons: () => ({ symbolFor: () => ({}) }) }, '../lib/form-money': { newRecordId: kind => `${kind}-1` },
  '../services/feedback': { feedback() {} },
  '../storage/choices': { addChoice: async choice => { if (fail) throw new Error(fail); calls.push(choice); } },
  './bulsa-button': { BulsaButton: 'Button' },
  './choice-editor': { ChoiceEditor: 'Editor' }, './overview-parts': { HueTile: 'Tile', quickAddTile: () => ({}) },
};
const made = { exports: {} };
vm.runInThisContext(`(function(require,module,exports){${ts.transpileModule(fs.readFileSync('src/components/quick-add-popups.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText}\n})`)(name => mocks[name] ?? load(`src/${name.replace('../', '')}.ts`), made, made.exports);
const nodes = tree => Array.isArray(tree) ? tree.flatMap(nodes) : tree && typeof tree === 'object' ? [tree, ...nodes(tree.props?.children), ...nodes(tree.props?.footer)] : [];
const saved = [];
const draw = () => { cursor = 0; return nodes(made.exports.QuickAddForm({ chip: null, chips: [], onSave: async chip => { saved.push(chip); }, onClose() {} })); };
const one = (type, match = () => true) => draw().find(node => node.type === type && match(node.props))?.props;
const list = () => one('Categories'), names = () => list().sections[0].options.map(option => option.name);
const settle = () => new Promise(resolve => setImmediate(() => setImmediate(resolve)));

(async () => {
  assert.deepEqual(names(), ['Food', 'Transport', 'Bills', 'Shopping', 'School', 'Other']); assert.equal(one('Editor'), undefined);
  one('Field', props => props.label === 'Name').onChangeText('Court');
  one('Amount').onChangeText('150');
  assert.equal(list().add.label, 'New category');
  assert.deepEqual([one('Top').title, draw().filter(node => node.type === 'Button').map(node => node.props.title)], ['New quick add', ['Add']], 'The X closes it, so there is no Cancel');

  // A name that is refused keeps the window open and says why; nothing is chosen.
  list().add.onPress(); assert.equal(one('Editor').kind, 'expense');
  fail = 'You already have that choice.'; one('Editor').onSave('Food', null); await settle();
  assert.deepEqual([one('Editor').error, list().value, calls], [fail, '', []]);
  one('Editor').onClose(); list().add.onPress(); assert.equal(one('Editor').error, '', 'An old error does not come back');

  // Saved once, read back everywhere, chosen, and what was typed before is still there.
  fail = ''; one('Editor').onSave('Badminton', '🏸'); one('Editor').onSave('Badminton', '🏸'); await settle();
  assert.deepEqual(calls, [{ id: 'choice-1', kind: 'expense', name: 'Badminton', icon: '🏸' }, 'refresh']);
  assert.equal(one('Editor'), undefined); assert.equal(list().value, 'Badminton'); assert(names().includes('Badminton'));
  one('Button').onPress(); await settle();
  assert.deepEqual(saved, [{ id: 'chip-1', name: 'Court', category: 'Badminton', amountCentavos: 15000 }]);
  console.log('Quick add category checks passed: same window, one save, chosen at once, errors stay in the window.');
})().catch(error => { console.error(error); process.exit(1); });
