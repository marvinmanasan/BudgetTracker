// The amount line of every limit card: the link or Edit stands at its end, the words go under first, and the amount is never cut.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const load = require('./load-typescript.cjs').createLoader();
const jsx = (type, props) => ({ type, props });
let width = 0, fontScale = 1, font;
const compile = (file, mocks) => {
  const module = { exports: {} };
  vm.runInThisContext(`(function(require,module,exports){${ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText}})`)(name => { assert(name in mocks, name); return mocks[name]; }, module, module.exports);
  return module.exports;
};
const react = { 'react/jsx-runtime': { jsx, jsxs: jsx }, 'react-native': { Text: 'Text', View: 'View', StyleSheet: { create: s => s, absoluteFill: {} } } };
const money = compile('src/components/money-text.tsx', { ...react, react: { memo: part => part }, 'react-native-reanimated': { __esModule: true, default: { createAnimatedComponent: part => part } }, 'react-native-worklets': {}, '../constants/motion': {}, '../hooks/money-privacy': {}, '../lib/money': load('src/lib/money.ts') });
const { LimitAmount } = compile('src/components/limit-amount.tsx', { ...react, './money-text': money, '../constants/shape': load('src/constants/shape.ts'), '../lib/responsive': load('src/lib/responsive.ts'),
  '../hooks/use-bulsa-theme': { useBulsaLook: () => ({ colors: { text: 'text', muted: 'muted', warning: 'warning' } }) }, '../hooks/use-responsive': { useResponsive: () => ({ contentWidth: width, fontScale }) },
  './bulsa-ui': { Chip: 'Chip', Icons: {} }, './flow-parts': { RealMoney: 'RealMoney' }, './overview-parts': { EndLink: 'EndLink', useAmountFont: () => font } });

const styleOf = node => Object.assign({}, ...[node.props.style].flat(9).filter(Boolean));
const draw = (remaining, link) => {
  const row = LimitAmount({ remaining, words: remaining < 0 ? 'over limit' : 'left to spend', action: { label: link ? 'Budgets' : 'Edit', link, onPress() {} } }), [words, end] = row.props.children;
  return { beside: styleOf(row).flexDirection === 'row', amount: words.props.children[0], text: words.props.children[1], words, end };
};
for (const [theme, link] of ['stitched', 'denim', 'capiz'].flatMap(theme => [[theme, true], [theme, false]])) {
  font = money.amountFont(theme);
  for (width of [288, 328, 371]) for (fontScale of [1, 1.3, 2]) for (const centavos of [-12600, 576000, 123456789]) {
    const at = `${theme} ${link ? 'link' : 'Edit'} ${width} x${fontScale} ${centavos}`, line = draw(centavos, link), { whole, cents } = money.moneyParts(Math.abs(centavos));
    const fits = money.fitAmount(whole, cents, font, 32 * fontScale, 20 * fontScale, line.amount.props.maxWidth);
    assert.equal(line.amount.props.centavos, Math.abs(centavos)); assert(line.amount.props.maxWidth <= width - 36, at);
    if (line.beside) assert.equal(fits, 1, `${at}: beside the action the amount keeps its size`);
    assert.equal(styleOf(line.words).flexWrap, 'wrap', 'The words go under the amount by themselves');
    assert.equal(line.end.props.children.type, link ? 'EndLink' : 'Chip');
    // At the usual text size every amount up to the hundred thousands keeps its link or button on its own line.
    if (fontScale === 1 && centavos !== 123456789) assert(line.beside, at);
    if (fontScale === 1 && centavos === 123456789) { assert.equal(line.beside, width === 371, at); assert.equal(fits, 1, `${at}: whole and full size`); }
    if (fontScale === 2 && centavos === 123456789) assert(!line.beside, at);
    if (line.beside) assert.equal(styleOf(line.end).height, 38 * fontScale, 'Centred on the amount, without adding height');
  }
}
font = money.amountFont('capiz'); width = 328; fontScale = 1;
assert.equal(draw(-100, true).amount.props.color, 'warning'); assert.equal(styleOf(draw(-100, true).text).color, 'warning');
console.log('Limit amount checks passed: link and Edit at the end of the amount, in three looks, three widths and three text sizes.');
