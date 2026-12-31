// Builds assets/fonts/figtree-peso-600.ttf: Figtree SemiBold with a peso sign.
// Figtree has no ₱, so the phone would draw it in another font beside Figtree's digits. This adds one,
// made of Figtree's own P and two bars. Nothing else in the font changes. Figtree is under the SIL Open
// Font License 1.1 without a reserved name, which allows this; the result stays under the same license.
//
// Run after updating @expo-google-fonts/figtree:  node scripts/generate-peso-font.cjs
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'node_modules/@expo-google-fonts/figtree/600SemiBold/Figtree_600SemiBold.ttf'));

const PESO = 0x20B1;
// In font units (1000 to the em). The P moves right to leave room for the bars on its left.
const SHIFT = 24, ADVANCE = 648, BARS = [[24, 524, 624, 576], [24, 422, 624, 474]];

const tables = new Map();
for (let at = 0; at < source.readUInt16BE(4); at++) {
  const entry = 12 + at * 16, start = source.readUInt32BE(entry + 8);
  tables.set(source.toString('latin1', entry, entry + 4), Buffer.from(source.subarray(start, start + source.readUInt32BE(entry + 12))));
}
const cmap = tables.get('cmap'), head = tables.get('head'), maxp = tables.get('maxp'), hhea = tables.get('hhea'), post = tables.get('post');

/** Every character of the font and its glyph, from the format 4 table. */
function characters() {
  const map = new Map();
  for (let at = 0; at < cmap.readUInt16BE(2); at++) {
    const table = cmap.readUInt32BE(4 + at * 8 + 4);
    if (cmap.readUInt16BE(table) !== 4) continue;
    const parts = cmap.readUInt16BE(table + 6) / 2, field = (row, part) => table + 14 + (row ? 2 : 0) + 2 * (row * parts + part);
    for (let part = 0; part < parts; part++) {
      const last = cmap.readUInt16BE(field(0, part)), first = cmap.readUInt16BE(field(1, part)), add = cmap.readUInt16BE(field(2, part)), range = cmap.readUInt16BE(field(3, part));
      for (let char = first; char <= last && char < 0xFFFF; char++) {
        const glyph = range ? cmap.readUInt16BE(field(3, part) + range + 2 * (char - first)) : char;
        if (glyph || !range) map.set(char, (glyph + add) & 0xFFFF);
      }
    }
  }
  return map;
}
const chars = characters();
if (chars.has(PESO)) throw new Error('Figtree has its own peso sign now. Use the font as it is and delete this script.');
const count = maxp.readUInt16BE(4), long = head.readInt16BE(50) === 1;
const offsets = Array.from({ length: count + 1 }, (_, at) => long ? tables.get('loca').readUInt32BE(at * 4) : tables.get('loca').readUInt16BE(at * 2) * 2);

/** The contours of a simple glyph, as [x, y, onCurve]. */
function contours(glyph) {
  const data = tables.get('glyf').subarray(offsets[glyph], offsets[glyph + 1]), amount = data.readInt16BE(0);
  if (amount < 1) throw new Error('P is no longer a simple glyph.');
  const ends = Array.from({ length: amount }, (_, at) => data.readUInt16BE(10 + at * 2)), points = ends.at(-1) + 1;
  let at = 10 + amount * 2; at += 2 + data.readUInt16BE(at);
  const flags = [];
  while (flags.length < points) { const flag = data[at++]; flags.push(flag); if (flag & 8) for (let more = data[at++]; more > 0; more--) flags.push(flag); }
  const axis = (short, same) => { let value = 0; return flags.map(flag => { if (flag & short) value += flag & same ? data[at++] : -data[at++]; else if (!(flag & same)) { value += data.readInt16BE(at); at += 2; } return value; }); };
  const xs = axis(2, 16), ys = axis(4, 32);
  return ends.map((end, part) => Array.from({ length: end - (part ? ends[part - 1] : -1) }, (_, step) => { const point = (part ? ends[part - 1] + 1 : 0) + step; return [xs[point], ys[point], flags[point] & 1]; }));
}
function simpleGlyph(shapes) {
  const points = shapes.flat(), xs = points.map(point => point[0]), ys = points.map(point => point[1]);
  const start = Buffer.alloc(10 + shapes.length * 2 + 2);
  [shapes.length, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].forEach((value, at) => start.writeInt16BE(value, at * 2));
  let end = -1; shapes.forEach((shape, at) => start.writeUInt16BE(end += shape.length, 10 + at * 2));
  // Bit 6 of the first flag: the shapes overlap, so they are filled together.
  const flags = Buffer.from(points.map((point, at) => point[2] | (at ? 0 : 64)));
  const steps = values => { const out = Buffer.alloc(values.length * 2); values.forEach((value, at) => out.writeInt16BE(value - (at ? values[at - 1] : 0), at * 2)); return out; };
  const glyph = Buffer.concat([start, flags, steps(xs), steps(ys)]);
  return Buffer.concat([glyph, Buffer.alloc((4 - glyph.length % 4) % 4)]);
}
// Clockwise, like the outside of the P.
const bar = ([left, bottom, right, top]) => [[left, bottom, 1], [left, top, 1], [right, top, 1], [right, bottom, 1]];
const letter = contours(chars.get(0x50)).map(shape => shape.map(([x, y, on]) => [x + SHIFT, y, on]));
const peso = simpleGlyph([...letter, ...BARS.map(bar)]);

const glyf = tables.get('glyf'), pad = Buffer.alloc((4 - glyf.length % 4) % 4), startOfPeso = glyf.length + pad.length;
tables.set('glyf', Buffer.concat([glyf, pad, peso]));
const loca = Buffer.alloc((count + 2) * 4);
[...offsets.slice(0, count), startOfPeso, startOfPeso + peso.length].forEach((value, at) => loca.writeUInt32BE(value, at * 4));
tables.set('loca', loca); head.writeInt16BE(1, 50);

const wide = hhea.readUInt16BE(34), hmtx = tables.get('hmtx'), widths = Buffer.alloc((count + 1) * 4);
for (let at = 0; at < count; at++) {
  widths.writeUInt16BE(hmtx.readUInt16BE(Math.min(at, wide - 1) * 4), at * 4);
  widths.writeInt16BE(at < wide ? hmtx.readInt16BE(at * 4 + 2) : hmtx.readInt16BE(wide * 4 + (at - wide) * 2), at * 4 + 2);
}
widths.writeUInt16BE(ADVANCE, count * 4); widths.writeInt16BE(BARS[0][0], count * 4 + 2);
tables.set('hmtx', widths); hhea.writeUInt16BE(count + 1, 34); maxp.writeUInt16BE(count + 1, 4);
maxp.writeUInt16BE(Math.max(maxp.readUInt16BE(6), letter.flat().length + 8), 6); maxp.writeUInt16BE(Math.max(maxp.readUInt16BE(8), letter.length + 2), 8);

// Glyph names would need a new entry too. Version 3 leaves them out; nothing on a phone reads them.
post.writeUInt32BE(0x00030000, 0); tables.set('post', post.subarray(0, 32));

chars.set(PESO, count);
const runs = [];
for (const [char, glyph] of [...chars].sort((a, b) => a[0] - b[0])) {
  const last = runs.at(-1);
  if (last && last.last + 1 === char && last.add === ((glyph - char) & 0xFFFF)) last.last = char; else runs.push({ first: char, last: char, add: (glyph - char) & 0xFFFF });
}
runs.push({ first: 0xFFFF, last: 0xFFFF, add: 1 });
const parts = runs.length, power = 2 ** Math.floor(Math.log2(parts)), length = 16 + parts * 8;
const words = [4, length, 0, parts * 2, power * 2, Math.log2(power), parts * 2 - power * 2, ...runs.map(run => run.last), 0, ...runs.map(run => run.first), ...runs.map(run => run.add), ...runs.map(() => 0)];
const map = Buffer.alloc(12 + length);
map.writeUInt16BE(1, 2); map.writeUInt16BE(3, 4); map.writeUInt16BE(1, 6); map.writeUInt32BE(12, 8);
words.forEach((word, at) => map.writeUInt16BE(word, 12 + at * 2));
tables.set('cmap', map);

const sum = data => { let total = 0; for (let at = 0; at < data.length; at += 4) total = (total + (at + 4 <= data.length ? data.readUInt32BE(at) : Buffer.concat([data.subarray(at), Buffer.alloc(4)]).readUInt32BE(0))) >>> 0; return total; };
head.writeUInt32BE(0, 8);
const names = [...tables.keys()].sort(), directory = Buffer.alloc(12 + names.length * 16), body = [];
source.copy(directory, 0, 0, 12);
let place = directory.length;
names.forEach((name, at) => {
  const data = tables.get(name), entry = 12 + at * 16;
  directory.write(name, entry, 'latin1'); directory.writeUInt32BE(sum(data), entry + 4); directory.writeUInt32BE(place, entry + 8); directory.writeUInt32BE(data.length, entry + 12);
  const filled = Buffer.concat([data, Buffer.alloc((4 - data.length % 4) % 4)]); body.push(filled); place += filled.length;
});
const font = Buffer.concat([directory, ...body]);
font.writeUInt32BE((0xB1B0AFBA - sum(font)) >>> 0, directory.readUInt32BE(12 + names.indexOf('head') * 16 + 8) + 8);
const out = path.join(root, 'assets/fonts/figtree-peso-600.ttf');
fs.writeFileSync(out, font);
console.log(`Wrote ${path.relative(root, out)}: ${count + 1} glyphs, ${font.length} bytes.`);
