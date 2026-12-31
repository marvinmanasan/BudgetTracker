// Large text: the amount of a review popup keeps its cents, headings keep the bottoms of their
// letters, and Calendar days stay readable.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const load = require('./load-typescript.cjs').createLoader();
const responsive = load('src/lib/responsive.ts');
const jsx = { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }), Fragment: 'Fragment' };
let width = 411, fontScale = 1;
const colors = { ...load('src/constants/bulsa.ts').LightColors, font: 'Bitter' };
const mocks = {
  react: { memo: part => part, useEffect() {}, useState: value => [value, () => {}], useMemo: run => run(), useCallback: run => run }, 'react/jsx-runtime': jsx,
  'react-native': { Text: 'Text', TextInput: 'TextInput', View: 'View', Modal: 'Modal', Pressable: 'Pressable', ScrollView: 'Scroll', KeyboardAvoidingView: 'Keyboard', Platform: { OS: 'android' }, StyleSheet: { create: s => s, absoluteFill: {} }, useWindowDimensions: () => ({ width, fontScale }) },
  'react-native-reanimated': { default: { createAnimatedComponent: part => part }, useReducedMotion: () => false, useSharedValue: value => ({ get: () => value, set() {} }) },
  'react-native-worklets': {}, 'react-native-safe-area-context': { SafeAreaView: 'Safe' },
  '../lib/responsive': responsive, '../lib/money': load('src/lib/money.ts'), '../lib/preferences': { DEFAULT_PREFERENCES: { themeStyle: 'stitched' } },
  '../constants/motion': { Motion: {} }, '../constants/shape': load('src/constants/shape.ts'), '../constants/raised': load('src/constants/raised.ts'), '../constants/type': load('src/constants/type.ts'),
  '../hooks/money-privacy': {}, '../services/feedback': { withInteractionSound: run => run },
  '../hooks/use-bulsa-theme': { useBulsaLook: () => ({ colors }), useBulsaTheme: () => ({ colors, preferences: {} }), useBulsaStyles: make => make(colors) },
  '../hooks/use-fit': require('./load-typescript.cjs').fitParts(() => ({ width, fontScale })),
  '../hooks/use-responsive': { useResponsive: () => ({ width, fontScale, screenPadding: responsive.screenPadding(width) }) },
  '../hooks/use-category-icons': { useCategoryIcons: () => ({ symbolFor: () => 'icon' }) }, '../hooks/use-current-date': { useCurrentDate: () => '2026-12-31' },
  '../lib/day-names': load('src/lib/day-names.ts'), '../lib/display-date': load('src/lib/display-date.ts'), '../lib/month-calendar': load('src/lib/month-calendar.ts'),
  'expo-router': {}, './bulsa-button': {}, './bulsa-symbol': { BulsaSymbol: 'Symbol' }, './activity-row': { RecordRow: 'Row' }, './activity-parts': { RoundArrow: 'Arrow' },
};
const component = file => {
  const made = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(`src/components/${file}.tsx`, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
  vm.runInThisContext(`(function(require,module,exports){${code}\n})`, { filename: file })(name => mocks[name] ? { __esModule: true, ...mocks[name] } : require(name), made, made.exports);
  return made.exports;
};
const nodes = tree => Array.isArray(tree) ? tree.flatMap(nodes) : tree && typeof tree === 'object' ? [tree, ...nodes(tree.props?.children)] : [];
const flat = node => node == null || typeof node === 'boolean' ? '' : typeof node !== 'object' ? String(node) : Array.isArray(node) ? node.map(flat).join('') : flat(node.props.children);

const money = component('money-text'); mocks['./money-text'] = money;
const form = component('bulsa-form'); mocks['./bulsa-form'] = form;
const { ReviewAmount } = component('flow-parts'), { CenteredPopup } = component('centered-popup');

// The amount is sized for the room the popup really has, so its cents are never cut.
for (width of [320, 360, 379, 380, 384, 411, 480, 600, 900]) {
  const popup = nodes(CenteredPopup({ plain: true, onClose() {}, children: 'review' }));
  const outside = popup.find(node => node.type === 'Keyboard').props.style.padding;
  const card = popup.find(node => node.props.style?.maxWidth).props.style.maxWidth;
  const inside = popup.find(node => node.type === 'Scroll').props.contentContainerStyle.padding;
  const room = Math.min(width - 2 * outside, card) - 2 * inside;
  for (const sign of ['+', '−', undefined]) for (const centavos of [99999, 100000, 2500000, 98765432, 100000000, 99999999999]) {
    const { maxWidth, size, centsSize } = ReviewAmount({ centavos, sign }).props, { whole, cents } = money.moneyParts(centavos);
    assert(maxWidth <= room, `${width} dp: the amount expects ${maxWidth} but the popup has ${room}`);
    for (const style of ['stitched', 'denim']) for (const scale of [1, 1.3, 1.5, 1.8, 2]) {
      const font = money.amountFont(style), text = (sign ?? '') + whole;
      const share = money.fitAmount(text, cents, font, size * scale, centsSize * scale, maxWidth);
      const drawn = (money.amountEm(text, font) * size + money.amountEm(cents, font) * centsSize) * scale * share;
      assert(drawn + (text + cents).length / 2 <= room, `${text}${cents} is cut at ${width} dp, ${scale}x, ${style}`);
    }
  }
}
// The bill sheet is the same popup, so it asks for the same room.
assert(fs.readFileSync('src/components/bill-sheet.tsx', 'utf8').includes('maxWidth={popupContentWidth(width)}'));

// Android 14 and later grow the line less than the letters, so a heading needs a taller line there.
// 32 was measured on Android 16 at 2x: g, p and y are whole. Usual sizes keep the drawn 24.
for (const [scale, line] of [[1, 24], [1.3, 24], [1.5, 32], [2, 32]]) { fontScale = scale; assert.equal(form.useUI().heading.lineHeight, line, `Heading line at ${scale}x`); }
for (const file of fs.readdirSync('src/components')) if (file.endsWith('.tsx')) assert(!/displayText\(\w+, 20, 24\)/.test(fs.readFileSync(`src/components/${file}`, 'utf8')), `${file}: use headingText for a heading`);

// Calendar: figures at usual text sizes, only the signs at large ones, and both totals under the month.
const { ActivityCalendar } = component('activity-calendar');
const row = (type, amount) => ({ key: type, type, amount });
const screen = data => nodes(ActivityCalendar({ sections: data.length ? [{ date: '2026-12-31', data }] : [], onOpen() {} }));
const both = [row('income', 7654321), row('expense', -12345)];
const dayText = () => { const day = screen(both).find(node => node.props?.date === '2026-12-31'); return flat(day.type(day.props)); };
fontScale = 1; assert.equal(dayText(), '31−123+76.5k'); fontScale = 1.3; assert.equal(dayText(), '31−123+76.5k');
fontScale = 1.5; assert.equal(dayText(), '31− +'); fontScale = 2; assert.equal(dayText(), '31− +');
const says = data => screen(data).map(flat);
assert(says(both).includes('₱123.45 spent · ₱76,543.21 income'));
assert(says([both[0]]).includes('₱76,543.21 income')); assert(says([both[1]]).includes('₱123.45 spent')); assert(says([]).includes('Nothing spent'));

console.log('Large text checks passed: whole amounts in popups, room under headings, Calendar signs and day totals.');
