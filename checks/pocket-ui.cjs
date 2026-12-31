// The pocket: its approved shape and stitches, its fabrics, and text that can be read on each of them.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript'), zlib = require('node:zlib');
const { createLoader } = require('./load-typescript.cjs');
const pictures = Object.fromEntries(['grain-leather', 'grain-denim', 'fabric-canvas', 'fabric-banig'].map(name => [`../../assets/images/${name}.png`, name]));
const { pocketLook, STITCH_FILL, BILL_COLORS } = createLoader(pictures)('src/constants/fabrics.ts');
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
for (const style of ['stitched', 'denim', 'capiz']) for (const dark of [false, true]) for (const fabric of ['theme', 'canvas', 'black-denim', 'banig']) {
  if (style === 'capiz' && fabric === 'theme') continue; // glass: checked below
  const look = pocketLook(fabric, style, dark), where = `${look.name}, ${style} ${dark ? 'dark' : 'light'}`;
  assert.equal(pocketLook(fabric, style, dark), look, 'The same object, so the face is not redrawn');
  const cloth = spots(look), worst = (color, share = 1) => Math.min(...cloth.map(spot => contrast(mix(rgb(color), spot, share), spot)));
  for (const [name, value] of [['amount', worst(look.text)], ['label', worst(look.muted)]]) { assert(value >= 4.5, `${name} on ${where}: ${value.toFixed(2)}`); lowest.push(value); }
  assert(worst(look.icon) >= 2.5 && contrast(rgb(look.icon), rgb(look.face)) >= 3, `icon on ${where}`);
  assert.equal(look.thread, THEME_COLORS[style === 'capiz' ? 'stitched' : style][dark ? 'dark' : 'light'].thread, 'The theme keeps its own stitching on every fabric');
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
  'react-native-svg': Object.fromEntries(['default', 'Circle', 'ClipPath', 'Defs', 'Ellipse', 'G', 'Image', 'LinearGradient', 'Path', 'Pattern', 'RadialGradient', 'Rect', 'Stop'].map(name => [name, name === 'default' ? 'Svg' : name])),
  '../constants/motion': { Motion: { bill: { expense: 'out', income: 'in' }, tuck: {}, tuckStagger: 50, paper: {}, paperWait: 0 } }, '../constants/fabrics': { BILL_COLORS },
  '../hooks/money-privacy': { useMoneyHidden: () => hidden },
  '../../assets/images/capiz-glow-light.png': 'glow-light', '../../assets/images/capiz-glow-dark.png': 'glow-dark',
};
function component(file) {
  const own = { exports: {} };
  vm.runInThisContext(`(function(require,module,exports){${ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText}})`)(name => mocks[name] ? { __esModule: true, ...(typeof mocks[name] === 'string' ? { default: mocks[name] } : mocks[name]) } : require(name), own, own.exports);
  return own.exports;
}
const billParts = mocks['./bills'] = component('src/components/bills.tsx'), shell = mocks['./capiz-art'] = component('src/components/capiz-art.tsx');
const { Pocket, PocketFace, PocketEye, POCKET_HEIGHT, pocketShape, pocketSeam, evenStitches } = component('src/components/pocket.tsx');

// The approved numbers, from the design files.
assert.equal(pocketShape(350, 170), 'M6 0 Q175 20 344 0 Q350 0 350 6 V136 Q350 170 316 170 H34 Q0 170 0 136 V6 Q0 0 6 0 Z');
assert.deepEqual(POCKET_HEIGHT, { overview: 170, wallets: 188 }); assert.equal(billParts.BILLS_ABOVE + POCKET_HEIGHT.overview, 224);
assert.equal(pocketSeam(350, 170, 10).path, 'M175 21.5 Q254.5 21.5 334 12.8 Q340 12 340 18 V136 A24 24 0 0 1 316 160 H34 A24 24 0 0 1 10 136 V18 Q10 12 16 12.8 Q95.5 21.5 175 21.5 Z');
// A whole number of even stitches at any width and height, on both sides of the middle.
for (let width = 272; width <= 552; width += 7) for (const height of [120, 170, 230, 301.5, 420]) for (const [inset, dash, gap] of [[10, 8, 6], [7, 5.5, 4.5], [12.5, 5.5, 4.5]]) {
  const { length } = pocketSeam(width, height, inset), { dashes, count } = evenStitches(length, dash, gap);
  assert(Number.isInteger(count)); assert(Math.abs((dashes[0] + dashes[1]) * count - length) < 1e-6); assert(Math.abs(dashes[0] - dash) < 0.1);
}

const nodes = tree => Array.isArray(tree) ? tree.flatMap(nodes) : tree && typeof tree === 'object' ? [tree, ...nodes(typeof tree.type === 'function' ? tree.type(tree.props) : tree.props?.children)] : [];
const leather = pocketLook('theme', 'stitched', false), blue = pocketLook('theme', 'denim', false);
assert(memoized.has(PocketFace), 'The face is memoized');
const seams = look => nodes(PocketFace({ width: 350, height: 170, look })).filter(node => node.props?.strokeDasharray).length;
assert.equal(seams(leather), 3, 'Leather: one line of shadow, thread and shine'); assert.equal(seams(blue), 6, 'Denim: two lines');
const rivets = look => nodes(PocketFace({ width: 552, height: 170, look })).filter(node => node.type === 'Circle' && node.props.r === 7 && node.props.fill !== '#000000').map(node => node.props.cx);
assert.deepEqual(rivets(leather), []); assert.deepEqual(rivets(blue), [10, 542]);
assert.equal(seams(pocketLook('theme', 'capiz', false)), 0, 'Glass is not sewn'); assert.equal(seams(pocketLook('canvas', 'capiz', true)), 3, 'Another fabric on Capiz has one line, as on Leather');
assert(nodes(PocketFace({ width: 350, height: 170, look: leather })).filter(node => node.props?.strokeDasharray).every(node => node.props.strokeDashoffset === node.props.strokeDasharray[0] / 2), 'A stitch lies on the middle');
const faceProps = nodes(Pocket({ look: leather, width: 350, children: 'x' })).find(node => node.type === PocketFace).props;
assert.deepEqual(Object.keys(faceProps).sort(), ['height', 'look', 'width'], 'The face knows nothing about amounts, bills or the paper');

const draw = props => { effects = []; sets = []; at = 0; const tree = Pocket({ look: leather, width: 350, children: 'x', ...props }); const all = nodes(tree); return { tree, all }; };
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
// The bills with a turned rectangle each: [corners, node]. down is how far the bill was tucked in.
const { BILLS, TUCKED, BILL_HEIGHT, DRAWN_WIDTH } = billParts;
const bills = all => all.filter(node => node.type === 'AnimatedView' && node.props.children?.props?.scale);
const corners = ({ left, top, width, turn }) => { const a = turn * Math.PI / 180; return [-1, 1].flatMap(x => [-1, 1].map(y => { const u = x * width / 2, v = y * BILL_HEIGHT / 2; return [left + width / 2 + u * Math.cos(a) - v * Math.sin(a), top + BILL_HEIGHT / 2 + u * Math.sin(a) + v * Math.cos(a)]; })); };
assert.equal(bills(draw({}).all).length, 3); assert(bills(draw({}).all).every(node => styleOf(node).transform[0].translateY === 0));
hidden = true; assert(bills(draw({}).all).every(node => styleOf(node).transform[0].translateY === TUCKED));
assert(bills(draw({ hidden: false }).all).every(node => styleOf(node).transform[0].translateY === 0)); hidden = false;
assert.equal(bills(draw({ hidden: true }).all).length, 0, 'A pocket without bills'); assert(!draw({ hidden: true }).all.some(node => node.type === 'Pressable' && [node.props.style({ pressed: false })].flat().some(style => style?.paddingTop)), 'and without their room');
// They fit in their room, stay on the pocket at every width, and tucked in none shows over the lip.
for (const bill of BILLS) {
  assert(Math.min(...corners(bill).map(corner => corner[1])) >= -billParts.BILLS_ABOVE);
  for (const [x, y] of corners(bill).filter(([, y]) => y < 0)) { const t = (x - 6) / (DRAWN_WIDTH - 12); assert(y + TUCKED > 40 * t * (1 - t), `${x}, ${y}`); }
}
for (const width of [272, 288, 350, 371, 552]) for (const [at, node] of bills(draw({ width }).all).entries()) {
  const { scale } = node.props.children.props, middle = styleOf(node).left - (BILLS[at].left - 8) * scale;
  for (const [x] of corners(BILLS[at])) assert(middle + x * scale >= 6 && middle + x * scale <= width - 6, `${width}: ${middle + x * scale}`);
}
// Every theme has its own bills, and none carries a number.
for (const style of ['stitched', 'denim', 'capiz']) {
  const all = draw({ look: pocketLook('theme', style, false) }).all;
  assert.deepEqual(all.filter(node => node.type === 'Rect' && node.props.rx === 6).map(node => node.props.fill), BILL_COLORS[style].map(bill => bill.face));
  assert.equal(all.find(node => node.type === 'Rect' && node.props.rx === 5).props.fill, BILL_COLORS[style][2].face, 'The moving bill is the one in front');
}
assert(!/SvgText|<Text/.test(fs.readFileSync('src/components/bills.tsx', 'utf8')), 'Nothing on a bill is text');

// Glass: a dark or pale face of shell. The blurred bills go out with the bills, and are not on another fabric.
const glass = dark => pocketLook('theme', 'capiz', dark), glow = all => all.find(node => node.type === 'Image' && /glow/.test(JSON.stringify(node.props.href)));
const seen = () => styleOf(draw({ look: glass(false) }).all.filter(node => node.type === 'AnimatedView' && glow(nodes(node))).at(-1)).opacity;
assert.equal(seen(), 1); hidden = true; assert.equal(seen(), 0); hidden = false;
assert.equal(glow(draw({}).all), undefined); assert.equal(glow(draw({ look: pocketLook('banig', 'capiz', false) }).all), undefined); assert.equal(glow(draw({ look: glass(true), hidden: true }).all), undefined);
const { SHELL, PEARL } = shell;
for (const dark of [false, true]) for (const kind of ['glass', 'panel']) {
  const look = glass(dark), { panes, light: shine, down } = SHELL[`${kind}${dark ? 'Dark' : 'Light'}`], face = rgb(look.face);
  // The lightest and the darkest square, the blurred bills at their strongest, and the light where the text begins, 38 under the lip.
  const strongest = shine * Math.max(0, 1 - 38 / 170 / (down || 1)), under = [face, ...PEARL.flatMap(color => panes.map(strength => mix(rgb(color), face, strength)))];
  const all = under.flatMap(spot => [spot, ...BILL_COLORS.capiz.map(bill => mix(rgb(bill.face), spot, 0.26))]).flatMap(spot => [spot, mix([255, 255, 255], spot, strongest)]);
  for (const name of ['text', 'muted']) { const value = Math.min(...all.map(spot => contrast(rgb(look[name]), spot))); assert(value >= 4.5, `${name} on ${kind} ${dark ? 'dark' : 'light'}: ${value.toFixed(2)}`); lowest.push(value); }
  for (const name of ['icon', 'thread', 'star']) assert(Math.min(...under.map(spot => contrast(rgb(look[name]), spot))) >= 3, `${name} on ${kind}`);
}
// Few drawings for many squares, whole squares at any width, and always the same ones.
for (const width of [272, 350, 552]) { const { panes } = shell.shellSquares(width, 170, 35, 0.62); assert(panes.length <= 18); assert.deepEqual(panes, shell.shellSquares(width, 170, 35, 0.62).panes); assert(Math.max(...panes.flatMap(pane => [...pane.path.matchAll(/M([\d.]+) /g)].map(found => Number(found[1])))) < width - 30); }

// The paper: only when there is something to say, and named for the screen reader.
const paper = all => all.find(node => node.type === 'Pressable' && node.props.accessibilityState?.expanded !== undefined);
states = []; assert.equal(paper(draw({}).all), undefined);
const find = { title: '9th ride this week.', text: '₱117 so far', open: false, onPress() {} };
states = []; assert.equal(paper(draw({ find }).all).props.accessibilityLabel, 'Note from your pocket');
states = []; assert.equal(paper(draw({ find: { ...find, open: true } }).all).props.accessibilityLabel, '9th ride this week. ₱117 so far');

// It stands in front of the bills, so its blank edge can be seen and tapped, and behind the face.
states = []; { const all = draw({ find }).all, place = part => all.indexOf(part); assert(place(bills(all).at(-1)) < place(paper(all)) && place(paper(all)) < place(all.find(node => node.type === PocketFace))); assert(paper(all).props.hitSlop.top + 8 >= 48); }

// The whole note is read. It fits in the room of the bills; a taller note moves the pocket down by the rest, so it never covers what is above.
states = []; const noted = { find: { ...find, open: true } }, text = draw(noted).all.find(node => node.type === 'Text' && node.props.onLayout);
assert.equal(text.props.numberOfLines, undefined);
const lowered = height => { text.props.onLayout({ nativeEvent: { layout: { height } } }); draw(noted); effects.forEach(run => run()); return Math.max(...sets.map(set => set?.to ?? 0)); };
assert.equal(lowered(20), 0); assert.equal(lowered(40), 2); assert.equal(lowered(80), 42, 'Large text');

// The eye is the named button; the big area behind it is not a second one.
{ const { width, height } = styleOf(PocketEye({ look: leather, onPress() {} })); assert(width >= 48 && height >= 48); }
for (const style of ['stitched', 'denim', 'capiz']) { const [shine, color, mark] = pocketLook('theme', style, false).snap; for (const under of [shine, color]) assert(contrast(rgb(mark), rgb(under)) >= 4.5, `The mark on the ${style} button`); }
assert.equal(PocketEye({ look: leather, onPress() {} }).props.accessibilityLabel, 'Hide amounts'); hidden = true; assert.equal(PocketEye({ look: leather, onPress() {} }).props.accessibilityLabel, 'Show amounts');
states = []; assert.equal(draw({ onPress() {} }).all.find(node => node.type === 'Pressable').props.accessible, false);
console.log(`Pocket checks passed: approved shape and seams, still face, one play per move, text at least ${Math.min(...lowest).toFixed(2)} to 1 on all fabrics.`);
