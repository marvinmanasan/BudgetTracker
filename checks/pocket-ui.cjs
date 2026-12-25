// The pocket: its approved shape and stitches, its fabrics, and text that can be read on each of them.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript'), zlib = require('node:zlib');
const { createLoader } = require('./load-typescript.cjs');
const pictures = Object.fromEntries(['grain-leather', 'grain-denim', 'fabric-canvas', 'fabric-banig'].map(name => [`../../assets/images/${name}.png`, name]));
const { pocketLook, STITCH_FILL } = createLoader(pictures)('src/constants/fabrics.ts');
const { THEME_COLORS } = createLoader()('src/constants/bulsa.ts');

// Pixels of a palette PNG as [red, green, blue, alpha].
function readPicture(name) {
  const file = fs.readFileSync(`assets/images/${name}.png`), chunks = {};
  for (let at = 8; at < file.length;) { const size = file.readUInt32BE(at), type = file.toString('latin1', at + 4, at + 8); chunks[type] = Buffer.concat([chunks[type] ?? Buffer.alloc(0), file.subarray(at + 8, at + 8 + size)]); at += size + 12; }
  const width = chunks.IHDR.readUInt32BE(0), height = chunks.IHDR.readUInt32BE(4), bits = chunks.IHDR[8];
  assert.equal(chunks.IHDR[9], 3, `${name} has a palette`);
  const raw = zlib.inflateSync(chunks.IDAT), row = Math.ceil(width * bits / 8), pixels = [];
  let above = Buffer.alloc(row);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (row + 1)], line = Buffer.from(raw.subarray(y * (row + 1) + 1, (y + 1) * (row + 1)));
    for (let x = 0; x < row; x++) {
      const a = x ? line[x - 1] : 0, b = above[x], c = x ? above[x - 1] : 0, p = a + b - c;
      const paeth = Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c;
      line[x] = line[x] + [0, a, b, (a + b) >> 1, paeth][filter] & 255;
    }
    above = line;
    for (let x = 0; x < width; x++) { const color = line[x * bits >> 3] >> (8 - bits - x * bits % 8) & (1 << bits) - 1; pixels.push([...chunks.PLTE.subarray(color * 3, color * 3 + 3), chunks.tRNS?.[color] ?? 255]); }
  }
  return { width, height, pixels };
}
const rgb = hex => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));
const light = color => { const [r, g, b] = color.map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return r * 0.2126 + g * 0.7152 + b * 0.0722; };
const contrast = (a, b) => { const [x, y] = [light(a), light(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const mix = (over, under, share) => over.map((v, i) => v * share + under[i] * (1 - share));
// The cloth is averaged over 2 by 2 dp, about the thickness of a letter. The worst such spot counts.
const PATCH = 4;
function spots(look) {
  const { width, height, pixels } = readPicture(look.image), face = rgb(look.face);
  assert.equal(width, look.imageSize * 2); assert.equal(height, look.imageSize * 2);
  const seen = pixels.map(pixel => mix(pixel.slice(0, 3), face, pixel[3] / 255 * look.imageOpacity)), result = [];
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const sum = [0, 0, 0];
    for (let j = 0; j < PATCH; j++) for (let i = 0; i < PATCH; i++) { const pixel = seen[(y + j) % height * width + (x + i) % width]; for (let c = 0; c < 3; c++) sum[c] += pixel[c]; }
    result.push(sum.map(v => v / PATCH ** 2));
  }
  return result;
}
const lowest = [];
for (const style of ['stitched', 'denim']) for (const dark of [false, true]) for (const fabric of ['theme', 'canvas', 'black-denim', 'banig']) {
  const look = pocketLook(fabric, style, dark), where = `${look.name}, ${style} ${dark ? 'dark' : 'light'}`;
  assert.equal(pocketLook(fabric, style, dark), look, 'The same object, so the face is not redrawn');
  const cloth = spots(look), worst = (color, share = 1) => Math.min(...cloth.map(spot => contrast(mix(rgb(color), spot, share), spot)));
  for (const [name, value] of [['amount', worst(look.text)], ['cents', worst(look.text, look.centsOpacity)], ['label', worst(look.muted)]]) { assert(value >= 4.5, `${name} on ${where}: ${value.toFixed(2)}`); lowest.push(value); }
  assert(worst(look.icon) >= 2.5 && contrast(rgb(look.icon), rgb(look.face)) >= 3, `icon on ${where}`);
  assert.equal(look.thread, THEME_COLORS[style][dark ? 'dark' : 'light'].thread, 'The theme keeps its own stitching on every fabric');
  if (fabric === 'theme') { assert.equal(look.face, THEME_COLORS[style][dark ? 'dark' : 'light'].summary); assert.equal(look.name, style === 'denim' ? 'Blue denim' : 'Leather'); }
}
for (const style of ['stitched', 'denim']) for (const mode of ['light', 'dark']) { const { surface, track } = THEME_COLORS[style][mode]; for (const under of [surface, track]) assert(contrast(rgb(STITCH_FILL[style][mode]), rgb(under)) >= 3, 'Sewn stitches differ from the card and from empty stitches'); }
assert(['fabric-canvas', 'fabric-banig'].every(name => fs.statSync(`assets/images/${name}.png`).size < 5000));

// Draw the pocket with plain objects.
const jsx = { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }), Fragment: 'Fragment' };
let hidden = false, effects = [], sets = [], refs = null, handle, states = [], at = 0;
const memoized = new Set();
const mocks = {
  react: { memo: part => { memoized.add(part); return part; }, useEffect: run => effects.push(run), useImperativeHandle: (_, make) => { handle = make(); }, useRef: first => refs ??= { current: first }, useState: first => { const own = at++; states[own] ??= first; return [states[own], next => { states[own] = next; }]; } },
  'react/jsx-runtime': jsx, 'react-native': { Pressable: 'Pressable', Text: 'Text', View: 'View', StyleSheet: { create: s => s, absoluteFill: {} } },
  'react-native-reanimated': { default: { View: 'AnimatedView' }, Extrapolation: {}, useAnimatedStyle: f => f(), withDelay: (_, next) => next, withTiming: (to, how) => ({ to, how }), useSharedValue: value => ({ get: () => value, set: next => sets.push(next) }),
    interpolate: (x, from, to) => { let i = from.findIndex(stop => x <= stop); i = Math.max(1, i); return to[i - 1] + (to[i] - to[i - 1]) * (x - from[i - 1]) / (from[i] - from[i - 1]); } },
  'react-native-svg': Object.fromEntries(['default', 'Circle', 'ClipPath', 'Defs', 'G', 'Image', 'Path', 'Pattern', 'RadialGradient', 'Rect', 'Stop'].map(name => [name, name])),
  '../constants/motion': { Motion: { bill: { expense: 'out', income: 'in' }, tuck: {}, tuckStagger: 50, paper: {}, paperWait: 0 } },
  '../hooks/money-privacy': { useMoneyHidden: () => hidden },
};
const module_ = { exports: {} };
vm.runInThisContext(`(function(require,module,exports){${ts.transpileModule(fs.readFileSync('src/components/pocket.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText}})`)(name => mocks[name] ? { __esModule: true, ...mocks[name] } : require(name), module_, module_.exports);
const { Pocket, PocketFace, PocketEye, POCKET_HEIGHT, pocketShape, pocketSeam } = module_.exports;

// The approved numbers, from the design files.
assert.equal(pocketShape(342, 168), 'M6 0 Q171 20 336 0 Q342 0 342 6 V138 Q342 168 312 168 H30 Q0 168 0 138 V6 Q0 0 6 0 Z');
assert.deepEqual(POCKET_HEIGHT, { overview: 168, wallets: 228 });
for (const [height, inset, pitch, gap, dash] of [[168, 10, 14, 6, 8.022], [228, 10, 14, 6, 7.939], [120, 10, 14, 6, 8.06], [228, 7, 10, 4.5, 5.53], [228, 12, 10, 4.5, 5.47]]) {
  const seam = pocketSeam(342, height, inset, pitch, gap); assert(Math.abs(seam.dash[0] - dash) <= 0.002, `${height}/${inset}: ${seam.dash[0]}`);
}
assert.equal(pocketSeam(342, 168, 10, 14, 6).path, 'M10 17 V138 Q10 158 30 158 H312 Q332 158 332 138 V17 Q171 33 10 17 Z');
// A whole number of even stitches at any width and height.
for (let width = 272; width <= 552; width += 7) for (const height of [168, 228, 301.5, 420]) for (const [inset, pitch, gap] of [[10, 14, 6], [7, 10, 4.5], [12, 10, 4.5]]) {
  const { dash, stitches } = pocketSeam(width, height, inset, pitch, gap); assert(Number.isInteger(stitches)); assert(Math.abs(dash[0] + dash[1] - pitch) < 0.15);
}

const nodes = tree => Array.isArray(tree) ? tree.flatMap(nodes) : tree && typeof tree === 'object' ? [tree, ...nodes(typeof tree.type === 'function' ? tree.type(tree.props) : tree.props?.children)] : [];
const leather = pocketLook('theme', 'stitched', false), blue = pocketLook('theme', 'denim', false);
assert(memoized.has(PocketFace), 'The face is memoized');
const seams = look => nodes(PocketFace({ width: 342, height: 168, look })).filter(node => node.props?.strokeDasharray).length;
assert.equal(seams(leather), 3, 'Leather: one line of shadow, thread and shine'); assert.equal(seams(blue), 6, 'Denim: two lines');
const rivets = look => nodes(PocketFace({ width: 552, height: 168, look })).filter(node => node.type === 'Circle' && node.props.r === 7 && node.props.fill !== '#000000').map(node => node.props.cx);
assert.deepEqual(rivets(leather), []); assert.deepEqual(rivets(blue), [12, 540]);
const faceProps = nodes(Pocket({ look: leather, width: 342, children: 'x' })).find(node => node.type === PocketFace).props;
assert.deepEqual(Object.keys(faceProps).sort(), ['height', 'look', 'width'], 'The face knows nothing about amounts, bills or the paper');

const draw = props => { effects = []; sets = []; at = 0; const tree = Pocket({ look: leather, width: 342, children: 'x', ...props }); const all = nodes(tree); return { tree, all }; };
const styleOf = node => Object.assign({}, ...[node.props.style].flat(9).filter(Boolean));
const rising = all => all.filter(node => node.type === 'AnimatedView' && styleOf(node).width === 118)[0];
// Opening the screen: every shared value starts at its place, and no bill plays.
refs = null; states = []; let { all } = draw({ move: { id: 3, kind: 'expense', before: 2, after: 1 } });
assert.equal(styleOf(rising(all)).opacity, 0); effects.forEach(run => run());
assert(!sets.some(set => set?.how === 'out' || set?.how === 'in'), 'A move from before is not played');
// A new move plays once, with its own motion.
({ all } = draw({ move: { id: 4, kind: 'income', before: 1, after: 2 } })); effects.forEach(run => run()); assert.equal(sets.filter(set => set?.how === 'in').length, 1);
draw({ move: { id: 4, kind: 'income', before: 1, after: 2 } }); effects.forEach(run => run()); assert.equal(sets.filter(set => set?.how === 'in').length, 0);
sets = []; handle.play('expense'); assert.equal(sets.at(-1).how, 'out');
// Hidden: the bills start tucked in, without moving.
const bills = all => all.filter(node => node.type === 'AnimatedView' && [140, 150].includes(styleOf(node).width));
assert(bills(draw({}).all).every(node => styleOf(node).transform[0].translateY === 0));
hidden = true; assert(bills(draw({}).all).every(node => styleOf(node).transform[0].translateY === 34));
assert(bills(draw({ hidden: false }).all).every(node => styleOf(node).transform[0].translateY === 0)); hidden = false;
// The bills stay on the pocket at every width.
for (const width of [272, 342, 552]) for (const node of bills(draw({ width }).all)) { const { left, width: wide } = styleOf(node); assert(left >= 6 && left + wide <= width - 6); }

// The paper: only when there is something to say, and named for the screen reader.
const paper = all => all.find(node => node.type === 'Pressable' && node.props.accessibilityState?.expanded !== undefined);
states = []; assert.equal(paper(draw({}).all), undefined);
const find = { title: '9th ride this week.', text: '₱117 so far', open: false, onPress() {} };
states = []; assert.equal(paper(draw({ find }).all).props.accessibilityLabel, 'Note from your pocket');
states = []; assert.equal(paper(draw({ find: { ...find, open: true } }).all).props.accessibilityLabel, '9th ride this week. ₱117 so far');

// The whole note is read. One line covers the line above the pocket; a taller note moves the pocket down by the rest and 8.
states = []; const noted = { find: { ...find, open: true } }, text = draw(noted).all.find(node => node.type === 'Text' && node.props.onTextLayout);
assert.equal(text.props.numberOfLines, undefined);
const lowered = (height, line) => { text.props.onLayout({ nativeEvent: { layout: { height } } }); text.props.onTextLayout({ nativeEvent: { lines: [{ height: line }] } }); draw(noted); effects.forEach(run => run()); return Math.max(...sets.map(set => set?.to ?? 0)); };
assert.equal(lowered(20, 20), 0); assert.equal(lowered(40, 20), 28); assert.equal(lowered(60, 30), 38, 'Large text');

// The eye is the named button; the big area behind it is not a second one.
assert.equal(PocketEye({ look: leather, onPress() {} }).props.accessibilityLabel, 'Hide amounts'); hidden = true; assert.equal(PocketEye({ look: leather, onPress() {} }).props.accessibilityLabel, 'Show amounts');
states = []; assert.equal(draw({ onPress() {} }).all.find(node => node.type === 'Pressable').props.accessible, false);
console.log(`Pocket checks passed: approved shape and seams, still face, one play per move, text at least ${Math.min(...lowest).toFixed(2)} to 1 on all fabrics.`);
