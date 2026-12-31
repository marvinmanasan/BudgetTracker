// The shared look of 3.0.0: tile colors, solid icons, readable colors in all four looks, and the message above the tab bar.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const load = require('./load-typescript.cjs').createLoader({ '../../assets/fonts/material-symbols-filled.ttf': 1 });
const { THEME_COLORS, TILE_COLORS, tileColors } = load('src/constants/bulsa.ts');
const icons = load('src/lib/category-icons.ts'), raised = load('src/constants/raised.ts');
const jsx = (type, props, key) => ({ type, props, key });
const nodes = t => Array.isArray(t) ? t.flatMap(nodes) : t && typeof t === 'object' ? [t, ...nodes(t.props?.children)] : [];
const styleOf = node => Object.assign({}, ...[typeof node.props.style === 'function' ? node.props.style({ pressed: false }) : node.props.style].flat(9).filter(Boolean));

// One color per name: the drawings' own, then the same one every time.
assert.deepEqual(['Food', ' transport ', 'Bills', 'Shopping', 'School', 'Other', 'Health'].map(icons.tileHue), ['red', 'blue', 'gold', 'plum', 'teal', 'slate', 'green']);
assert.deepEqual(['cash', 'gcash', 'gotyme', 'maribank', 'maya'].map(id => icons.tileHue('wallet-' + id)), ['green', 'blue', 'teal', 'orange', 'green']);
assert.equal(icons.tileHue('Badminton'), icons.tileHue(' badminton '));
const names = Array.from({ length: 200 }, (_, at) => `Custom ${at}`);
assert.deepEqual(new Set(names.map(icons.tileHue)), new Set(Object.keys(TILE_COLORS)), 'Custom names use every color');
for (const name of ['constructor', '__proto__', 'toString', '', '🛒']) assert(icons.tileHue(name) in TILE_COLORS, name);
assert.equal(icons.categorySymbol('Food').hue, 'red');
assert.equal(icons.categorySymbol('Pets', new Map([['pets', '🐶']])).hue, icons.tileHue('Pets'));

// The shared parts, drawn with each look.
let theme, width = 390, fontScale = 1;
const mocks = {
  react: { useState: value => [typeof value === 'function' ? value() : value, () => {}] }, 'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' },
  'react-native': { Platform: { OS: 'android' }, Pressable: 'Pressable', Text: 'Text', TextInput: 'TextInput', View: 'View' },
  './bulsa-symbol': { BulsaSymbol: 'Symbol' }, './budget-calendar': {}, './motion-views': { SegmentHighlight: 'Highlight' },
  '../hooks/use-bulsa-theme': { useBulsaTheme: () => theme ,useBulsaLook:() => theme }, '../hooks/use-current-date': {}, '../hooks/use-responsive': { useResponsive: () => ({ contentWidth: width - 48, fontScale, width, compact: width < 380 }) },
  '../services/feedback': {}, '../constants/motion': { Motion: { pressWide: { look: { transform: [{ scale: 0.97 }] } } } },
};
const module_ = { exports: {} };
const code = ts.transpileModule(fs.readFileSync('src/components/bulsa-ui.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
vm.runInThisContext('(function(require,module,exports){' + code + '})')(name => mocks[name] ?? load(name.replace('..', 'src') + '.ts'), module_, module_.exports);
const { IconTile, Chip, SegmentedControl, ListRow, Icons, walletIdIcon, walletIcon } = module_.exports;

const luminance = hex => { const [r, g, b] = hex.slice(1).match(/../g).map(v => parseInt(v, 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return r * 0.2126 + g * 0.7152 + b * 0.0722; };
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const readable = (ink, face, least, what) => assert(contrast(ink, face) >= least, `${what}: ${contrast(ink, face).toFixed(2)}`);

for (const [look, sets] of Object.entries(THEME_COLORS)) for (const [mode, C] of Object.entries(sets)) {
  const dark = mode === 'dark', at = `${look} ${mode}`;
  theme = { colors: C, dark };
  const tile = props => { const node = IconTile(props), icon = node.props.children; return { face: styleOf(node).backgroundColor, ink: icon.props.tintColor, filled: icon.props.filled }; };
  const hue = name => tileColors(C, dark, name).face, inkOf = name => tileColors(C, dark, name).ink;
  assert.deepEqual(tile({ icon: icons.categorySymbol('Food') }), { face: hue('red'), ink: inkOf('red'), filled: true });
  assert.deepEqual(tile({ icon: Icons.wallet }), C.paleTiles ? { face: hue('teal'), ink: inkOf('teal'), filled: true } : { face: C.summary, ink: C.thread, filled: true }, 'No hue: a piece of the pocket');
  assert.equal(tile({ icon: icons.categorySymbol('Food'), tone: 'income' }).face, hue('green'));
  assert.equal(tile({ icon: icons.categorySymbol('Transport'), tone: 'warning' }).face, hue('red'), 'A warning wins over the category color');
  assert.equal(tile({ icon: Icons.wallet, tone: 'warning', hue: 'teal' }).face, hue('teal'));
  assert.equal(tile({ icon: walletIdIcon('wallet-cash') }).face, tile({ icon: walletIcon('Cash') }).face);
  assert.equal(walletIdIcon(undefined).hue, undefined);

  for (const name of Object.keys(TILE_COLORS)) {
    readable(inkOf(name), hue(name), 4.5, `${at} ${name} tile`);
    const chip = Chip({ label: 'Food', icon: { ...Icons.wallet, hue: name }, selected: true, stacked: true }), look_ = styleOf(chip);
    readable(C.text, look_.backgroundColor, 4.5, `${at} ${name} chosen chip`);
    for (const icon of nodes(chip).filter(n => n.type === 'Symbol')) readable(icon.props.tintColor, look_.backgroundColor, 3, `${at} ${name} chosen chip icon`);
    readable(look_.borderColor, C.surface, 3, `${at} ${name} chosen chip border`);
  }
  // Choosing a chip never changes its size.
  for (const stacked of [true, false]) {
    const [on, off] = [true, false].map(selected => styleOf(Chip({ label: 'Food', icon: Icons.wallet, selected, stacked })));
    assert.equal(on.paddingHorizontal + on.borderWidth, off.paddingHorizontal + off.borderWidth);
    if (stacked) assert.equal(on.paddingVertical + on.borderWidth, off.paddingVertical + off.borderWidth);
  }
  const value = styleOf(Chip({ kind: 'value', label: 'Today' })), add = styleOf(Chip({ kind: 'add', label: 'New' }));
  assert.equal(value.backgroundColor, C.button); assert.equal(value.boxShadow, raised.buttonShadow(C)); assert.equal(add.borderStyle, 'dashed');

  // Segmented control: the groove shows on the page, and both kinds of label can be read.
  const control = SegmentedControl({ label: 'Period', options: [{ value: 'a', label: 'Day' }, { value: 'b', label: 'Week' }], value: 'a', onChange() {} });
  assert.equal(styleOf(control).backgroundColor, C.groove);
  assert(contrast(C.groove, dark ? C.segment : C.background) >= 1.3, `${at} groove: against the page in light, against its chosen piece in dark`);
  if (!dark) assert(contrast(C.groove, C.segment) >= 1.3, `${at} groove: against its chosen piece`);
  const [day, week] = nodes(control).filter(n => n.type === 'Text');
  readable(styleOf(day).color, C.segment, 4.5, `${at} chosen segment`); readable(styleOf(week).color, C.groove, 4.5, `${at} other segment`);

  // One soft shadow on light looks, an edge on dark ones.
  assert.equal(raised.cardShadow(C), dark ? `${raised.ring(C)}, inset 0px 1px 0px rgba(255,255,255,0.05)` : '0px 4px 12px rgba(0,0,0,0.08)');
  assert.equal(raised.buttonShadow(C), dark ? raised.ring(C) : `${raised.ring(C)}, 0px 4px 12px rgba(0,0,0,0.08)`);
  assert.equal(raised.floatShadow(C), dark ? `${raised.ring(C)}, 0px 4px 16px rgba(0,0,0,0.5)` : '0px 4px 16px rgba(0,0,0,0.16)');
  readable(C.onPrimary, C.primary, 4.5, `${at} main button`);
  readable(C.accent, C.button, 4.5, `${at} second button`); readable(C.warning, C.button, 4.5, `${at} delete button`);
  readable(C.onSummary, C.summary, 4.5, `${at} active tab`); readable(C.thread, C.summary, 3, `${at} active tab icon`); readable(C.muted, C.surface, 4.5, `${at} other tab`);
  const message = raised.messageColors(C);
  readable(message.ink, message.face, 4.5, `${at} message`); readable(message.muted, message.face, 4.5, `${at} message detail`);
  for (const shadow of [raised.cardShadow(C), raised.floatShadow(C), raised.TILE_EDGE]) for (const part of shadow.split(/,(?![^()]*\))/)) assert.match(part.trim(), /^(inset )?(-?\d+px ){3}(-?\d+px )?(#|rgba)/, 'Android needs whole px lengths');
}
// No other tinted shadow: only the pocket, the paper in it and what is sewn on it throw their own.
for (const file of fs.readdirSync('src', { recursive: true }).filter(name => /\.tsx?$/.test(name) && !/pocket\.tsx$|fabrics\.ts$/.test(name))) for (const [, rgb] of fs.readFileSync('src/' + file, 'utf8').matchAll(/(?:boxShadow|SHADOW)[^\n]*?rgba\((\d+, ?\d+, ?\d+)/g)) assert(['0,0,0', '255,255,255'].includes(rgb.replaceAll(' ', '')), `${file} has a tinted shadow`);
theme = { colors: THEME_COLORS.stitched.light, dark: false };
const rowLines = last => nodes(ListRow({ title: 'Food', icon: Icons.wallet, onPress() {}, last })).filter(n => n.type === 'View' && styleOf(n).height === 1);
assert.equal(rowLines(true).length, 0); assert.equal(styleOf(rowLines(false)[0]).left, 52, 'The line starts under the text');

// Every icon of the list is in the font file, and the plain icons of the app are in the list.
{
  const { FILLED_SYMBOLS } = load('src/constants/filled-symbols.ts'), all = require('../node_modules/expo-symbols/src/android/symbols.json');
  const font = fs.readFileSync('assets/fonts/material-symbols-filled.ttf');
  const tables = Array.from({ length: font.readUInt16BE(4) }, (_, i) => 12 + i * 16);
  const cmap = font.readUInt32BE(tables.find(p => font.toString('latin1', p, p + 4) === 'cmap') + 8), inFont = new Set();
  for (let i = 0; i < font.readUInt16BE(cmap + 2); i++) {
    const sub = cmap + font.readUInt32BE(cmap + 4 + i * 8 + 4);
    if (font.readUInt16BE(sub) !== 4) continue;
    const segments = font.readUInt16BE(sub + 6) / 2;
    for (let s = 0; s < segments; s++) for (let c = font.readUInt16BE(sub + 16 + segments * 2 + s * 2); c <= font.readUInt16BE(sub + 14 + s * 2) && c < 0xffff; c++) inFont.add(c);
  }
  for (const [name, glyph] of Object.entries(FILLED_SYMBOLS)) { assert.equal(glyph, all[name], name); assert(inFont.has(glyph), `${name} is missing in the font`); }
  for (const icon of [...Object.values(Icons), ...icons.CUSTOM_CATEGORY_ICONS.map(item => item.symbol), ...['Food', 'Transport', 'Bills', 'Shopping', 'School', 'Other', 'Salary', 'Allowance', 'Freelance', 'Business', 'Gift', 'Transfer Fee', 'x'].map(name => icons.categorySymbol(name))]) assert(icon.android in FILLED_SYMBOLS, icon.android);
}

// The saved message stays above the tab bar, also when large text gives the bar two rows.
{
  const listeners = []; let index = 0, path = '/backup';
  const own = { ...mocks, '../hooks/money-privacy': { useMoneyHidden: () => false }, react: { useEffect() {}, useSyncExternalStore: (subscribe, read) => { listeners[index++] ??= subscribe(() => {}); return read(); } },
    'expo-router': { usePathname: () => path }, './motion-views': { MessageMotion: 'Moving' },
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ bottom: 24 }) },
    './bulsa-ui': { Icons }, '../services/feedback': { feedback() {}, withInteractionSound: run => run }, '../constants/raised': raised };
  const toast = { exports: {} };
  vm.runInThisContext('(function(require,module,exports){' + ts.transpileModule(fs.readFileSync('src/components/saved-toast.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText + '})')(name => own[name] ?? require(name), toast, toast.exports);
  const bottom = () => { index = 0; return styleOf(toast.exports.SavedToastHost()).bottom; };
  assert.equal(bottom(), 120); toast.exports.liftSavedMessage(93); assert.equal(bottom(), 120); toast.exports.liftSavedMessage(170); assert.equal(bottom(), 182);
  // On a tab nothing is pinned above the bar, so the message sits 12 above it, as drawn.
  path = '/wallets'; assert.equal(bottom(), 182); toast.exports.liftSavedMessage(92); assert.equal(bottom(), 104); path = '/entry'; assert.equal(bottom(), 120);
}
console.log('Shared look checks passed: tile colors, solid icons in the font, readable labels in six looks, stable chip size, message above the tab bar.');
