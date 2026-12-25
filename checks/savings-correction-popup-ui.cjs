// Savings record popup: edit, review and delete steps, the phone's Back, and old messages.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const load = require('./load-typescript.cjs').createLoader();
let slots = [], cursor = 0, error = '', failure = '', updates = [], deletions = [], shown = [], closed = 0, saved = 0;
const jsx = { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) };
const mocks = {
  react: { useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial; return [slots[i], next => { slots[i] = next; }]; } },
  'react/jsx-runtime': jsx, 'react-native': { Text: 'Text', View: 'View' },
  './centered-popup': { CenteredPopup: 'Popup' }, './bulsa-form': { BackButton: 'Back', Field: 'Field', useUI: () => ({}) },
  './bulsa-button': { BulsaButton: 'Button' }, './bulsa-ui': { AmountCard: 'AmountCard', DateChip: 'DateChip', IconTile: 'IconTile', Icons: {} },
  '../hooks/use-ledger': { useSaveAction: () => ({ busy: false, error, clearError() { error = ''; }, run: async work => { error = ''; try { await work(); return true; } catch (cause) { error = cause.message; return false; } } }) },
  '../storage/savings': {
    updateSavingsContributionWithState: async (...args) => { if (failure) throw Error(failure); updates.push(args); return 'after update'; },
    deleteSavingsContributionWithState: async (...args) => { deletions.push(args); return 'after delete'; },
  },
  '../hooks/daily-store': { showSaved: (...args) => shown.push(args) }, '../hooks/use-savings': { savingsResource: 'savings' }, '../lib/savings-screen': load('src/lib/savings-screen.ts'),
};
for (const name of ['editing', 'display-date', 'money']) mocks[`../lib/${name}`] = load(`src/lib/${name}.ts`);
const mod = { exports: {} };
vm.runInThisContext('(function(require,module,exports){' + ts.transpileModule(fs.readFileSync('src/components/savings-correction-popup.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText + '})')(name => { assert(name in mocks, name); return mocks[name]; }, mod, mod.exports);
const nodes = tree => Array.isArray(tree) ? tree.flatMap(nodes) : tree && typeof tree === 'object' ? [tree, ...nodes(tree.props?.children), ...nodes(tree.props?.footer)] : [];
let record = { id: 'a', goalId: 'main', amountCentavos: 5000, date: '2026-12-08', note: '' };
let mode = 'edit';
const render = () => { cursor = 0; return mod.exports.SavingsCorrectionPopup({ record, mode, onClose: () => closed++, onSaved: () => saved++ }); };
const press = title => nodes(render()).find(n => n.type === 'Button' && n.props.title === title).props.onPress();
const input = label => nodes(render()).find(n => n.props?.label === label);
const shows = text => JSON.stringify(render()).includes(text);
const tick = () => new Promise(resolve => setImmediate(resolve));
(async () => {
  input('Amount saved').props.onChangeText('0'); press('Review Correction');
  assert(shows('Enter an amount above zero'));
  input('Amount saved').props.onChangeText('75.25');
  assert(!shows('Enter an amount above zero'), 'A corrected amount clears the old message');
  press('Review Correction');
  assert(shows('Review Savings Correction') && shows('₱75.25'));
  // The phone's Back leaves only the review. The typed values stay.
  render().props.onClose();
  assert.equal(closed, 0, 'Back on the review keeps the popup open');
  assert.equal(input('Amount saved').props.value, '75.25');
  press('Review Correction'); failure = 'Save failed'; press('Confirm Correction'); await tick();
  assert(shows('Save failed')); assert.equal(saved, 0);
  press('Keep Editing'); press('Review Correction');
  assert(!shows('Save failed'), 'A new review does not repeat the old failure');
  failure = ''; press('Confirm Correction'); await tick();
  assert.equal(saved, 1); assert.deepEqual(updates, [[{ ...record, amountCentavos: 7525 }, record]]);
  press('Keep Editing'); render().props.onClose(); assert.equal(closed, 1, 'Back on the edit step closes the popup');
  mode = 'delete'; slots = []; render().props.onClose(); assert.equal(closed, 2, 'Back on the delete step closes the popup');
  press('Delete Record'); await tick(); assert.deepEqual(deletions, [[record]]);
  assert.deepEqual(shown, [['savings', 'after update'], ['savings', 'after delete']], 'Each save shows the saved records at once, a failed one shows nothing');
  // An ipon record names its week on every step.
  record = { ...record, note: 'Week 9', week: 9 }; mode = 'edit'; slots = [];
  assert(shows('Edit Week 9')); press('Review Correction');
  input('Amount saved')?.props.onChangeText('400'); if (!shows('Review Savings Correction')) press('Review Correction');
  assert(shows('Week 9') && shows(' stays punched.'), 'A corrected amount keeps the week punched');
  mode = 'delete'; slots = []; assert(shows('Week 9 opens again on your card'), 'A deleted week can be punched again');
  console.log('Savings record popup passed: edit, review Back, cleared messages, save and delete.');
})().catch(cause => { console.error(cause); process.exitCode = 1; });
