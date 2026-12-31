// The parts of a sheet keep money whole: the amount field gets a size that fits, and Before and After
// stand in two columns only where both fit.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const load = require('./load-typescript.cjs').createLoader(), responsive = load('src/lib/responsive.ts');
let width = 390, fontScale = 1;
const colors = load('src/constants/bulsa.ts').LightColors, jsx = (type, props) => ({ type, props });
const mocks = {
  react: { useRef: current => ({ current }), useState: first => [first, () => {}] }, 'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' },
  'react-native': { KeyboardAvoidingView: 'Keyboard', Platform: { OS: 'android' }, Pressable: 'Pressable', ScrollView: 'Scroll', StyleSheet: { create: styles => styles }, Text: 'Text', TextInput: 'TextInput', View: 'View' },
  'react-native-safe-area-context': { useSafeAreaInsets: () => ({ top: 40, right: 0, bottom: 24, left: 0 }) },
  '../hooks/use-bulsa-theme': { useBulsaLook: () => ({ colors }) }, '../hooks/use-current-date': { useCurrentDate: () => '2026-12-31' },
  '../hooks/use-fit': require('./load-typescript.cjs').fitParts(),
  '../hooks/use-responsive': { useResponsive: () => ({ width, fontScale, screenPadding: responsive.screenPadding(width), contentWidth: responsive.contentWidth(width) }) },
  '../services/feedback': { interactionSound() {}, typingSound() {}, withInteractionSound: run => run },
  './budget-calendar': { BudgetCalendar: 'Calendar' }, './bulsa-form': { useUI: () => ({ round: {} }) }, './bulsa-symbol': { BulsaSymbol: 'Symbol' }, './bulsa-ui': { ChangeAmounts: 'Change', friendlyDate: text => text, Icons: {} },
};
const made = { exports: {} };
vm.runInThisContext(`(function(require,module,exports){${ts.transpileModule(fs.readFileSync('src/components/bottom-sheet.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText}\n})`)(name => mocks[name] ?? load(`src/${name.replace('../', '')}.ts`), made, made.exports);
const { BeforeAfter, SheetAmount, SheetScreen, SheetTop } = made.exports;
const nodes = tree => Array.isArray(tree) ? tree.flatMap(nodes) : tree && typeof tree === 'object' ? [tree, ...nodes(tree.props?.children)] : [];
const styleOf = node => Object.assign({}, ...[node.props.style].flat(3).filter(Boolean));

const rows = [{ label: 'Cash', before: '₱3,420.00', after: '₱3,300.00' }, { label: 'Total Budget', before: '₱24,860.00', after: '₱24,740.00' }];
const table = list => nodes(BeforeAfter({ rows: list }));
let drawn = table(rows);
assert.equal(drawn.filter(node => node.type === 'Text').map(node => node.props.children).join(), 'Before,After,Cash,₱3,420.00,₱3,300.00,Total Budget,₱24,860.00,₱24,740.00');
assert(drawn.some(node => node.props.accessibilityLabel === 'Cash, ₱3,420.00 to ₱3,300.00'), 'A row is read as one sentence');
for (width of [320, 360, 390, 411]) for (fontScale of [1, 1.3, 2]) for (const amount of ['₱1.00', '₱24,860.00', '₱999,999,999.00']) {
  drawn = table([{ label: 'Total Budget', before: amount, after: amount }]);
  if (drawn.some(node => node.type === 'Change')) continue;
  const cell = styleOf(drawn.find(node => node.props.children === amount)).width;
  assert(cell >= responsive.estimateTextWidth(amount, 15, fontScale, true) && 2 * cell + 24 < responsive.popupContentWidth(width) - 36, `${amount} fits its column at ${width} dp, ${fontScale}x`);
}
width = 320; fontScale = 2;
assert.equal(table(rows).filter(node => node.type === 'Change').length, 2, 'Without room each new amount follows the old one');

for (width of [320, 390]) for (fontScale of [1, 1.3, 2]) for (const value of ['', '120.00', '18,500.00', '9,999,999.99']) {
  const input = nodes(SheetAmount({ value, onChangeText() {} })).find(node => node.type === 'TextInput'), { fontSize, height } = styleOf(input);
  const ems = 0.72 + [...(value || '0.00')].reduce((sum, char) => sum + (/[.,]/.test(char) ? 0.25 : 0.63), 0);
  assert(ems * fontSize * fontScale <= responsive.contentWidth(width) - 36 && height >= 48, `${value || 'empty'} fits at ${width} dp, ${fontScale}x`);
  if (width === 390 && fontScale === 1 && value.length < 8) assert.equal(fontSize, 48);
}

let closed = 0;
const close = nodes(SheetTop({ title: 'Add Expense', onClose: () => closed++ })).find(node => node.type === 'Pressable');
assert.deepEqual([close.props.accessibilityLabel, close.props.accessibilityRole], ['Close', 'button']); close.props.onPress(); assert.equal(closed, 1);
assert.equal(nodes(SheetTop({ title: 'Add Expense', onClose() {}, disabled: true })).find(node => node.type === 'Pressable').props.disabled, true, 'Nothing closes it while it saves');
const screen = nodes(SheetScreen({ header: 'top', children: 'form' }));
assert.equal(screen.find(node => node.type === 'Keyboard').props.offset, styleOf(screen[0]).paddingTop, 'The keyboard room counts what is above the sheet');
console.log('Bottom sheet checks passed: whole amounts at every width and text size, Close, and room for the keyboard.');
