// "45+30" in an amount field is one amount, to the centavo.
const assert = require('node:assert/strict');
const { createLoader } = require('./load-typescript.cjs');
const { parseAmountToCentavos: parse } = createLoader()('src/lib/money.ts');
assert.equal(parse('45+30+12'), 8700); assert.equal(parse('0.10+0.20'), 30, 'No rounding'); assert.equal(parse('1,250.50 + 49.50'), 130000);
assert.equal(parse('45+'), 4500, 'A plus that waits for its amount does not count'); assert.equal(parse('45'), 4500);
for (const bad of ['', '+', '+45', '45++3', '45+x', '45+0', '45-3', '45+1.234', '1,5+3']) assert.equal(parse(bad), null, bad);
assert.equal(parse(`${Number.MAX_SAFE_INTEGER / 100 | 0}+1`) !== undefined, true); assert.equal(parse('90071992547409.91+1'), null, 'Too large to be exact');
console.log('amount sums ok');
