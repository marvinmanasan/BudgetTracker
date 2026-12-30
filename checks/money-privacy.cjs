// The hide switch (its own small store) and what an amount shows and says.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const { createLoader } = require('./load-typescript.cjs');
const money = createLoader()('src/lib/money.ts');
const fresh = () => createLoader()('src/hooks/money-privacy.ts');
const settle = () => new Promise(resolve => setImmediate(resolve));

(async () => {
  // Hidden until the saved choice is known, so nothing flashes at start.
  let store = fresh();
  assert.equal(store.isMoneyHidden(), true);
  store.startMoneyPrivacy(false, async () => true);
  assert.equal(store.isMoneyHidden(), false);

  // Changes at once, before the save ends.
  let saves = [], finish = [];
  const slow = hidden => { saves.push(hidden); return new Promise((resolve, reject) => finish.push({ resolve, reject })); };
  store = fresh(); store.startMoneyPrivacy(false, slow);
  store.toggleMoneyHidden();
  assert.equal(store.isMoneyHidden(), true); assert.deepEqual(saves, [true]);
  // Quick taps while saving: one save at a time, and only the last choice is saved next.
  store.toggleMoneyHidden(); store.toggleMoneyHidden(); store.toggleMoneyHidden();
  assert.equal(store.isMoneyHidden(), false); assert.deepEqual(saves, [true]);
  finish.shift().resolve(true); await settle();
  assert.deepEqual(saves, [true, false]); finish.shift().resolve(true); await settle();
  assert.equal(store.isMoneyHidden(), false); assert.equal(finish.length, 0);
  // Back to the stored choice before the save ended: nothing more to save.
  saves = []; store.toggleMoneyHidden(); store.toggleMoneyHidden(); store.toggleMoneyHidden(); finish.shift().resolve(); await settle();
  assert.deepEqual(saves, [true]); assert.equal(store.isMoneyHidden(), true);

  // A failed save goes back, by an error or by false.
  for (const save of [async () => { throw new Error('disk'); }, async () => false]) {
    let told = 0;
    store = fresh(); store.startMoneyPrivacy(false, save, () => told++);
    store.setMoneyHidden(true); assert.equal(store.isMoneyHidden(), true);
    await settle(); assert.equal(store.isMoneyHidden(), false); assert.equal(told, 1);
  }
  // A failure while a newer choice waits does not undo the newer choice.
  finish = []; let told = 0;
  store = fresh(); store.startMoneyPrivacy(true, slow, () => told++);
  store.toggleMoneyHidden(); store.toggleMoneyHidden(); finish.shift().reject(new Error('disk')); await settle();
  assert.equal(store.isMoneyHidden(), true); assert.equal(told, 0); assert.equal(finish.length, 0);
  // Settings that are read again during a save do not undo the tap; afterwards they count.
  store.toggleMoneyHidden(); store.startMoneyPrivacy(true, slow); assert.equal(store.isMoneyHidden(), false);
  finish.shift().resolve(true); await settle();
  store.startMoneyPrivacy(true, slow); assert.equal(store.isMoneyHidden(), true);

  assert.equal(store.amountText(5397100, true), '₱••••'); assert.equal(store.amountText(5397100, false), '₱53,971.00');

  // MoneyText, drawn with plain objects instead of a phone.
  let hidden = false;
  const jsx = { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }), Fragment: 'Fragment' };
  const mocks = {
    react: { memo: part => part, useEffect() {}, useState: value => [value, () => {}] },
    'react/jsx-runtime': jsx,
    'react-native': { Text: 'Text', TextInput: 'TextInput', View: 'View', StyleSheet: { create: s => s, absoluteFill: {} }, useWindowDimensions: () => ({ fontScale: scale }) },
    'react-native-reanimated': { default: { createAnimatedComponent: part => part }, useAnimatedProps: f => f(), useAnimatedStyle: f => f(), useReducedMotion: () => false, useSharedValue: value => ({ get: () => value, set() {} }), withTiming: value => value },
    'react-native-worklets': { scheduleOnRN() {} },
    '../constants/motion': { Motion: {} }, '../lib/money': money,
    '../hooks/money-privacy': { ...store, useMoneyHidden: () => hidden },
  };
  let scale = 1;
  const module_ = { exports: {} };
  vm.runInThisContext(`(function(require,module,exports){${ts.transpileModule(fs.readFileSync('src/components/money-text.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText}})`)(name => mocks[name] ? { __esModule: true, ...mocks[name] } : require(name), module_, module_.exports);
  const { MoneyText, amountFont, moneyParts, amountEm, fitAmount, fade } = module_.exports;

  // The UI-thread formatter always says the same as the shared one (with a real minus sign).
  for (const centavos of [0, 1, 9, 10, 99, 100, 99999, 100000, 99999999, 100000000, 123456789012, Number.MAX_SAFE_INTEGER, -1, -100, -123456789]) {
    const { whole, cents } = moneyParts(centavos);
    assert.equal(whole + cents, money.formatCentavos(centavos).replace('-', '−'));
  }
  const flat = node => node == null || node === false || node === true ? '' : typeof node !== 'object' ? String(node) : Array.isArray(node) ? node.map(flat).join('') : flat(node.props.children);
  const flatStyle = style => Object.assign({}, ...[style].flat(9).filter(Boolean));
  const font = amountFont('denim', 'Bitter');
  assert.equal(amountFont('denim', 'Bitter'), font, 'The same object, so a memoized amount is not redrawn');
  const draw = props => MoneyText({ centavos: 5397100, font, color: '#FFFFFF', size: 42, lineHeight: 48, centsSize: 28, centsOpacity: 0.8, ...props });
  let view = draw({});
  assert.equal(flat(view), '₱53,971.00'); assert.equal(view.props.accessibilityLabel, '₱53,971.00');
  assert.equal(draw({ sign: '−', label: 'Expenses' }).props.accessibilityLabel, 'Expenses, -₱53,971.00');

  hidden = true; assert.equal(flat(draw({})), '₱53,971.00', 'The switch alone hides nothing: only balances pass hidden');
  view = draw({ hidden, label: 'Total Budget' });
  assert.equal(flat(view), '₱••••'); assert.equal(view.props.accessibilityLabel, 'Total Budget, Amounts hidden');
  assert(!JSON.stringify(view).includes('53'), 'No part of a hidden amount is anywhere in the drawing');
  assert(!JSON.stringify(draw({ hidden, sign: '+' })).includes('+'), 'A hidden amount has no sign');
  hidden = false; assert.equal(flat(draw({ hidden: true })), '₱••••');

  // While the news of a save waits, the old total stays, on screen and for the screen reader.
  view = draw({ moved: { waiting: 5400000, playing: null } });
  assert.equal(flat(view), '₱54,000.00'); assert.equal(view.props.accessibilityLabel, '₱54,000.00');

  // One line always fits, at every width and text size, for the longest amount too.
  for (const width of [224, 264, 294, 504]) for (scale of [1, 1.3, 2]) for (const centavos of [5397100, -99999999999999]) for (const style of ['stitched', 'denim']) {
    const face = amountFont(style), text = draw({ centavos, font: face, maxWidth: width }).props.children[0];
    const size = flatStyle(text.props.style).fontSize, { whole, cents } = moneyParts(centavos);
    assert(size > 0 && size <= 42 * scale + 1e-9);
    assert(amountEm(whole, face) * size + amountEm(cents, face) * size * 28 / 42 + (whole + cents).length / 2 <= width, `${style} ${width} at ${scale}: Android draws each character up to half a pixel wider`);
    assert.equal(text.props.numberOfLines, 1);
  }
  assert.equal(fitAmount('₱1', '.00', font, 42, 28), 1);
  assert.equal(fade('#FFFFFF', 0.8), '#FFFFFFCC');
  console.log('Hide money checks passed: at once, saved in the background, last tap wins, goes back on failure, nothing leaks while hidden.');
})().catch(error => { console.error(error); process.exit(1); });
