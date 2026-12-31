// The quick add editor: remove with Undo, order by finger and by screen reader, six at most, add and
// change. And no part of Overview or Wallets writes an amount past the hide switch.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const load = require('./load-typescript.cjs').createLoader();
const chip = (name, position, more = {}) => ({ id: name.toLowerCase(), name, category: 'Food', amountCentavos: 4500, position, confirmed: true, needsCategory: false, ...more });
let chips, calls, slots, cursor, leave, endUndo, stopped, fail = false, said = [];
const store = async (call, next) => { calls.push(call); if (fail) throw new Error('Disk is full.'); return next(); };
const jsx = (type, props) => ({ type, props });
const mocks = {
  react: { useState(first) { const at = cursor++; if (!(at in slots)) slots[at] = first; return [slots[at], next => { slots[at] = typeof next === 'function' ? next(slots[at]) : next; }]; }, useRef(current) { const at = cursor++; return slots[at] ??= { current }; }, useEffect(work) { leave = work(); } },
  'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' },
  'react-native': { AccessibilityInfo: { announceForAccessibility: text => said.push(text) }, StyleSheet: { create: styles => styles }, Text: 'Text', View: 'View' },
  'react-native-safe-area-context': { useSafeAreaInsets: () => ({ bottom: 0 }) },
  'components/bulsa-form': { BackButton: 'Back', ReadState: 'Read', useUI: () => ({}) }, 'components/bulsa-screen': { BulsaScreen: 'Screen' }, 'components/bulsa-ui': { Chip: 'Chip', Icons: {} }, 'components/screen-top': { ScreenTop: 'Top' },
  'components/overview-parts': { cardLook: () => ({}) }, 'components/quick-add-popups': { QuickAddForm: 'Form' }, 'components/undo-message': { UndoMessage: 'UndoMessage' },
  'components/quick-add-list': { QuickAddRow: 'Row', useRowHeights: () => ({ stacked: false, row: 64, heightOf: item => item?.needsCategory ? 124 : 64 }) },
  'hooks/daily-store': { quickAddsResource: {}, showSaved: (_, saved) => { chips = saved; } }, 'hooks/shared-data': { useSharedResource: () => ({ data: chips, loading: false, error: '', reload() {} }) },
  'hooks/use-bulsa-theme': { useBulsaTheme: () => ({ colors: {} }) ,useBulsaLook:() => ({ colors: {} }) }, 'hooks/use-quick-add': { afterUndoTime: end => { endUndo = end; stopped = false; return () => { stopped = true; }; } },
  'services/feedback': { feedback() {} },
  'storage/quick-adds': {
    addQuickAdd: input => store('add', () => [...chips, { ...chip(input.name, chips.length), ...input }]), updateQuickAdd: input => store('update', () => chips.map(item => item.id === input.id ? { ...item, ...input } : item)),
    removeQuickAdd: id => store(`remove ${id}`, () => chips.filter(item => item.id !== id)), reorderQuickAdds: ids => store(`order ${ids}`, () => ids.map(id => chips.find(item => item.id === id))),
  },
};
const module_ = { exports: {} };
vm.runInThisContext(`(function(require,module,exports){${ts.transpileModule(fs.readFileSync('src/app/quick-adds.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText}\n})`)(name => {
  const path = name.replace('../', '');
  return mocks[path] ?? load(`src/${path}.ts`);
}, module_, module_.exports);
const nodes = tree => Array.isArray(tree) ? tree.flatMap(nodes) : tree && typeof tree === 'object' ? [tree, ...nodes(tree.props?.header), ...nodes(tree.props?.children)] : [];
const draw = () => { cursor = 0; return nodes(module_.exports.default()); };
const rows = () => draw().filter(node => node.type === 'Row').map(node => node.props).sort((a, b) => a.top - b.top);
const names = () => rows().map(row => row.chip.name).join();
const row = name => rows().find(item => item.chip.name === name);
const one = type => draw().find(node => node.type === type)?.props;
const settle = () => new Promise(resolve => setImmediate(() => setImmediate(resolve)));
const start = list => { chips = list; calls = []; slots = []; cursor = 0; };
const three = () => [chip('Jeep', 0), chip('Kape', 1), chip('Lunch', 2)];

(async () => {
  start(three());
  row('Kape').onRemove(row('Kape').chip); await settle();
  assert.deepEqual([names(), one('UndoMessage').message, calls], ['Jeep,Lunch', 'Kape removed.', []], 'Out of sight at once, removed when Undo is over');
  one('UndoMessage').onUndo();
  assert.deepEqual([names(), one('UndoMessage').message, calls, stopped], ['Jeep,Kape,Lunch', '', [], true], 'Undo brings back what was there');
  row('Kape').onRemove(row('Kape').chip); await settle(); endUndo(); await settle();
  assert.deepEqual([names(), calls], ['Jeep,Lunch', ['remove kape']]);
  row('Jeep').onRemove(row('Jeep').chip); await settle(); leave(); await settle();
  assert.deepEqual([calls.at(-1), chips.length], ['remove jeep', 1], 'Leaving the screen ends the Undo');
  start(three()); fail = true; row('Jeep').onRemove(row('Jeep').chip); await settle(); endUndo(); await settle(); fail = false;
  assert.equal(names(), 'Jeep,Kape,Lunch', 'A failed removal comes back'); assert(draw().some(node => node.props?.children === 'Jeep was not removed. Try again.'));

  // By finger: the others make room at once, one save when it is let go. Never below the last place.
  start(three());
  assert.deepEqual(rows().map(item => [item.top, item.lowest]), [[0, 128], [64, 128], [128, 128]]);
  row('Jeep').onHold('jeep', 0); row('Jeep').onHold('jeep', 70);
  assert.deepEqual([names(), calls], ['Kape,Jeep,Lunch', []]); assert.equal(row('Kape').disabled, true, 'One row at a time');
  row('Jeep').onDrop(); await settle();
  assert.deepEqual([names(), calls, row('Jeep').held], ['Kape,Jeep,Lunch', ['order kape,jeep,lunch'], false]);
  row('Jeep').onHold('jeep', 64); row('Jeep').onDrop(); await settle();
  assert.equal(calls.length, 1, 'The same place saves nothing');
  row('Lunch').onStep(row('Lunch').chip, -1); await settle();
  assert.deepEqual([names(), said.at(-1), row('Lunch').place], ['Kape,Lunch,Jeep', 'Lunch is now 2 of 3.', '2 of 3']);

  // Six at most; a new one and a change go to their own save, and a removal ends first.
  start([...three(), chip('A', 3), chip('B', 4), chip('C', 5)]);
  assert.equal(one('Chip').disabled, true); assert(draw().some(node => [node.props?.children].flat().join('').trim() === '6 of 6 used. Remove one to add another.'));
  row('C').onRemove(row('C').chip); await settle(); one('Chip').onPress();
  await one('Form').onSave({ id: 'n', name: 'Lugaw', category: 'Food', amountCentavos: 4050 });
  assert.deepEqual([calls, names(), one('Form')], [['remove c', 'add'], 'Jeep,Kape,Lunch,A,B,Lugaw', undefined]);
  row('Jeep').onEdit(row('Jeep').chip); await one('Form').onSave({ id: 'jeep', name: 'Trike', category: 'Food', amountCentavos: 2000 });
  assert.deepEqual([calls.at(-1), rows()[0].chip.name], ['update', 'Trike']);

  // The hide switch covers Total Budget and the wallet balances, and no other amount.
  const files = ['src/app/(tabs)/index.tsx', 'src/app/(tabs)/wallets.tsx', ...fs.readdirSync('src/components').filter(name => /^(overview-|wallet-list|quick-add-(section|message)|period-summary|spending-plan-preview|budget-rows)/.test(name)).map(name => `src/components/${name}`)];
  assert(files.length > 10);
  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8'), balances = /(overview-pocket|wallet-list)\.tsx$/.test(file);
    // quick-add-message listens only for a wallet's low amount.
    if (!file.endsWith('quick-add-message.tsx')) assert.equal(/useMoneyHidden\(\)/.test(source), balances, `${file} and the hide switch`);
    if (balances) assert.doesNotMatch(source, /<MoneyText (?![^>]*hidden=)/, `${file}: a balance can be hidden`);
  }
  console.log('Quick add editor checks passed: remove, Undo, order, limit of six, add, change and hidden amounts.');
})().catch(error => { console.error(error); process.exit(1); });
