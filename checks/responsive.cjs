// Screen-size rules: padding, content width, column fitting and stacking for small and large phones.
const assert = require('node:assert/strict');
const r = require('./load-typescript.cjs').createLoader()('src/lib/responsive.ts');

// Side padding: 16 dp on narrow phones, 20 dp from 380 dp up; content capped at 600 dp.
assert.equal(r.screenPadding(320), 16);
assert.equal(r.screenPadding(360), 16, 'Oppo A16 (360 dp) uses the compact padding');
assert.equal(r.screenPadding(379), 16);
assert.equal(r.screenPadding(380), 20);
assert.equal(r.screenPadding(411), 20);
assert.equal(r.contentWidth(360), 328);
assert.equal(r.contentWidth(411), 371);
assert.equal(r.contentWidth(390), 350, 'The width of the drawings');
assert.equal(r.contentWidth(1200), 560, 'Tablets keep the 600 dp content limit');
assert.equal(r.contentWidth(0), 0);

// Text estimates grow with the phone font setting and never shrink below the design size.
assert(r.estimateTextWidth('Transport', 16, 1.3) > r.estimateTextWidth('Transport', 16, 1));
assert.equal(r.estimateTextWidth('Food', 16, 0.85), r.estimateTextWidth('Food', 16, 1), 'Smaller font settings do not shrink layout room');
assert(r.estimateTextWidth('Food', 16, 1, true) > r.estimateTextWidth('Food', 16, 1));
assert.equal(r.longestWord(['Food', 'Mobile Data', 'Badminton']), 'Badminton');
assert.equal(r.longestWord([]), '');

// Column fitting.
assert.equal(r.fitColumns({ available: 300, gap: 4, minItemWidth: 64, max: 4 }), 4);
assert.equal(r.fitColumns({ available: 200, gap: 4, minItemWidth: 64, max: 4 }), 3);
assert.equal(r.fitColumns({ available: 50, gap: 4, minItemWidth: 64, max: 4 }), 1, 'Never fewer than one column');
// Yoga counts with 32 bits. Items that fill a row to the last digit then miss by a hair, and the last one goes to the next row.
for (const density of [2, 2.5, 2.625, 2.75, 3, 3.5]) for (let px = 200 * density; px < 600 * density; px++) for (const [gap, columns] of [[2, 4], [4, 3], [4, 4], [8, 4], [10, 2], [10, 3]]) {
  const available = Math.floor(px) / density, item = r.columnWidth(available, gap, columns), used = item * columns + gap * (columns - 1);
  assert(used <= available - 0.001 && used > available - 0.1, `${columns} in ${available}: ${used}`);
}
const width = r.columnWidth(292, 6, 2);
assert(width * 2 + 6 <= 292, 'Rounded column widths never overflow the row');

// Category chips: the longest word must fit on one line.
const grid = width => r.contentWidth(width) - 36;
const word = (text, scale = 1) => r.estimateTextWidth(text, 16, scale, true);
assert.equal(r.chipColumns({ gridWidth: grid(360), wordWidth: word('Transport') }), 2, 'Oppo A16: Transport stays whole in two columns');
assert.equal(r.chipColumns({ gridWidth: grid(411), wordWidth: word('Food') }), 3, 'Short labels keep three columns');
assert.equal(r.chipColumns({ gridWidth: grid(360), wordWidth: word('Transport', 2) }), 1, 'Very large text gets one chip per row');
assert.equal(r.chipColumns({ gridWidth: 0, wordWidth: 10 }), 1);

// Stacking side-by-side items.
assert.equal(r.shouldStack({ available: 300, gap: 8, itemWidths: [140, 140] }), false);
assert.equal(r.shouldStack({ available: 300, gap: 8, itemWidths: [150, 150] }), true);

// Activity rows: large text moves the amount above the text, so words stay whole.
assert.deepEqual([320, 360, 411].map(size => r.stackRecordRow(size, 1)), [false, false, false], 'Normal text keeps the usual row');
assert.deepEqual([320, 360, 411].map(size => r.stackRecordRow(size, 2)), [true, true, true]);
assert.equal(r.stackRecordRow(411, 1.3), false, 'Slightly larger text keeps the usual row on common phones');
assert.deepEqual([320, 360, 411].map(size => r.stackRecordRow(size, 1, true)), [true, false, false], 'The checkbox takes room on a very narrow phone');
assert.equal(r.stackRecordRow(411, 1.3, true), true);
assert.equal(r.stackRecordRow(411, 1.3, false, '+₱1,234,567.00'.length), true, 'A long amount leaves no room for the words beside it');
assert.equal(r.stackRecordRow(411, 1.3, false, '+₱76,543.21'.length), false);
assert.deepEqual([360, 411].map(size => r.stackRecordRow(size, 1, false, '+₱1,234,567.00'.length)), [false, false], 'Normal text keeps the usual row');
assert.equal(r.stackRecordRow(700, 1.6), false, 'A wide window has room for both');

console.log('Responsive layout checks passed: compact padding, content width, font-scale estimates, column fitting, chip columns and stacking.');
