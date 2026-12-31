// Makes assets/images/capiz-glow-*.png: the bills of the Capiz pocket, blurred, as they look through
// its glass. Our own drawing, plain Node, no packages. Run: node scripts/generate-capiz.cjs
// The places and colors are those of src/components/bills.tsx and BILL_COLORS.capiz.
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');

const WIDTH = 350, HEIGHT = 112, ABOVE = 60; // dp; the bills start above the picture
const SCALE = 0.5; // pixels per dp: blurred this much, more pixels show nothing more
const BLUR = 12, FACE = 170;
const BILLS = [
  { left: 18, top: -42, width: 176, turn: -4, color: [0xF6, 0xCD, 0xBC] },
  { left: 136, top: -44, width: 196, turn: 4, color: [0xF4, 0xE0, 0xA4] },
  { left: 69, top: -32, width: 212, turn: -0.6, color: [0xBC, 0xE6, 0xD4] },
];
const TALL = 120;

// Red, green and blue times alpha, and alpha, with some room around for the blur.
const EDGE = 40, wide = WIDTH + 2 * EDGE, tall = HEIGHT + ABOVE + EDGE;
let sheet = new Float64Array(wide * tall * 4);
for (let y = 0; y < tall; y++) for (let x = 0; x < wide; x++) for (const bill of BILLS) {
  const angle = -bill.turn * Math.PI / 180, dx = x + 0.5 - EDGE - bill.left - bill.width / 2, dy = y + 0.5 - ABOVE - bill.top - TALL / 2;
  const u = dx * Math.cos(angle) - dy * Math.sin(angle), v = dx * Math.sin(angle) + dy * Math.cos(angle);
  if (Math.abs(u) <= bill.width / 2 && Math.abs(v) <= TALL / 2) sheet.set([...bill.color, 1], (y * wide + x) * 4);
}
const reach = BLUR * 3, bell = Array.from({ length: 2 * reach + 1 }, (_, at) => Math.exp(-((at - reach) ** 2) / (2 * BLUR ** 2))), sum = bell.reduce((a, b) => a + b);
for (const [stepX, stepY] of [[1, 0], [0, 1]]) {
  const next = new Float64Array(sheet.length);
  for (let y = 0; y < tall; y++) for (let x = 0; x < wide; x++) for (let at = -reach; at <= reach; at++) {
    const fromX = x + at * stepX, fromY = y + at * stepY;
    if (fromX < 0 || fromY < 0 || fromX >= wide || fromY >= tall) continue;
    for (let c = 0; c < 4; c++) next[(y * wide + x) * 4 + c] += sheet[(fromY * wide + fromX) * 4 + c] * bell[at + reach] / sum;
  }
  sheet = next;
}

const table = Array.from({ length: 256 }, (_, at) => { let c = at; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ c >>> 1 : c >>> 1; return c >>> 0; });
const crc = data => { let c = 0xFFFFFFFF; for (const byte of data) c = table[(c ^ byte) & 255] ^ c >>> 8; return (c ^ 0xFFFFFFFF) >>> 0; };
const chunk = (type, data) => { const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8); out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc(body), body.length + 4); return out; };

// How much of the bills comes through: past the tint of the glass, the shell squares, and the light from above.
const GLASS = { light: { through: 0.26 * 0.74, light: 0.75 }, dark: { through: 0.2 * 0.94, light: 0.2 } };
for (const [name, glass] of Object.entries(GLASS)) {
  const w = WIDTH * SCALE, h = HEIGHT * SCALE, raw = Buffer.alloc(h * (1 + w * 4));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const seen = [0, 0, 0, 0], size = 1 / SCALE;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) for (let c = 0; c < 4; c++) seen[c] += sheet[((y * size + j + ABOVE) * wide + x * size + i + EDGE) * 4 + c] / size ** 2;
    const at = y * (1 + w * 4) + 1 + x * 4, light = glass.light * Math.max(0, 1 - (y + 0.5) * size / (FACE * 0.35));
    const alpha = Math.round(seen[3] * glass.through * (1 - light) * 255);
    if (alpha) raw.set([...seen.slice(0, 3).map(value => Math.round(value / seen[3])), alpha], at);
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8);
  const file = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
  fs.writeFileSync(path.join(__dirname, `../assets/images/capiz-glow-${name}.png`), file);
  console.log(`capiz-glow-${name}.png ${w} x ${h}, ${file.length} bytes`);
}
