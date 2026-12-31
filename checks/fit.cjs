// The app is drawn to the width of the phone, and its small text stays readable.
const assert = require('node:assert/strict');
const { createLoader } = require('./load-typescript.cjs');
const { APP_SIZES, SMALLEST, fitBox, fitScale, readableText, wholePixels } = createLoader()('src/lib/fit.ts');
assert.deepEqual(APP_SIZES, ['auto', 'compact', 'comfortable']);
assert.equal(fitScale(411), 1); assert.equal(fitScale(412), 1, 'The common widths are drawn as designed');
assert(Math.abs(fitScale(360) - 360 / 411) < 1e-9); assert.equal(fitScale(320), SMALLEST, 'Never smaller than this');
for (const width of [360, 375, 393, 430, 450]) assert(Math.abs(width / fitScale(width) - 411) < 1, `${width}: the same room as on the design`);
assert.equal(fitScale(500), 1.1); assert.equal(fitScale(600), 1, 'A tablet keeps the size'); assert.equal(fitScale(0), 1);
assert.equal(fitScale(360, 1.5), 1, 'Large text is never made smaller'); assert(fitScale(432, 1.5) > 1);
assert.equal(fitScale(360, 1, 'comfortable'), 1); assert.equal(fitScale(411, 1, 'compact'), SMALLEST); assert.equal(fitScale(800, 1, 'compact'), 1);
for (const width of [320, 340, 360, 390]) for (const size of [12, 13, 14]) { const scale = fitScale(width); assert(readableText(size, scale) * scale >= 12, `${size} at ${width}`); }
assert.equal(readableText(12, 1), 12);
// Yoga keeps the height it first worked out from flex. So a change of size may only change the values: with flex at one
// size and a height at another, the old height stays and the tab bar and Save Settings end below the screen.
for (const scale of [SMALLEST, 360 / 411, 1, 1.1]) {
  const box = fitBox(scale);
  assert.equal(box.flex, undefined, `${scale}: no flex`);
  for (const side of [box.width, box.height]) assert(Math.abs(parseFloat(side) * scale - 100) < 1e-9 && side.endsWith('%'), `${scale}: exactly the screen once it is drawn`);
}
assert.equal(fitBox(1).transform, undefined, 'No transform at the design size');
// Android draws a page in whole pixels. With a part of a pixel in our own width, a row that fits exactly loses its last item.
for (const density of [1.5, 2, 2.625, 2.75, 3, 3.5, 4]) for (let px = 300 * density; px < 600 * density; px += 7) for (const size of APP_SIZES) {
  const width = Math.floor(px) / density, wanted = fitScale(width, 1, size), scale = wholePixels(wanted, width, density), page = width / scale * density;
  assert(Math.abs(page - Math.round(page)) < 1e-6, `${width} at ${density}, ${size}: ${page} pixels`);
  assert(Math.abs(scale - wanted) < 0.002, 'The size itself does not change'); if (wanted === 1) assert.equal(scale, 1);
}
// flexBasis is kept like that height: one that changes with the width keeps the old one, as the squeezed tiles of Budgets did.
// Use width there. A number may stand here, or one that follows the text size, because that starts every screen again.
const fs = require('node:fs'), path = require('node:path');
const sources = fs.readdirSync('src', { recursive: true }).filter(name => name.endsWith('.tsx')).map(name => [path.basename(name), fs.readFileSync(path.join('src', name), 'utf8')]);
const steady = /^(\d+|'auto'|\d+ \* (Math\.max\(1, )?fontScale\)?|nameBasis)$/;
for (const [name, source] of sources) for (const [, value] of source.matchAll(/flexBasis: ((?:\([^)]*\)|[^,}(])+)/g)) assert(steady.test(value.trim()), `${name}: flexBasis ${value.trim()}`);
// React Native's own window size can stay the old one after a live change (foldables, two apps side by side).
assert(!/\{[^}]*\b(width|height)\b[^}]*\} = useWindowDimensions/.test(sources.map(([, source]) => source).join('\n')), 'Take the window from useWindow');
console.log('fit ok');
