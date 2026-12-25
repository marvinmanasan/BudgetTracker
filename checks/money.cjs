const assert = require("node:assert/strict");

const {
  parseAmountToCentavos,
  formatCentavos,
  spendingLimitProgressPercent,
  percentLabel,
  shortPesos,
} = require("../src/lib/money.ts");

assert.equal(parseAmountToCentavos("180.50"), 18050);
assert.equal(parseAmountToCentavos("1.234"), null);
assert.equal(formatCentavos(18050), "₱180.50");
assert.equal(formatCentavos(0), "₱0.00");
assert.equal(parseAmountToCentavos(""), null);
assert.equal(parseAmountToCentavos(" "), null);
assert.equal(parseAmountToCentavos("0"), null);
assert.equal(parseAmountToCentavos("-1"), null);
assert.equal(parseAmountToCentavos("hello"), null);
// Thousands separators, in the right places only.
assert.equal(parseAmountToCentavos("1,250.50"), 125050);
assert.equal(parseAmountToCentavos("12,345,678"), 1234567800);
for (const wrong of ["1,5", "1,25", "12,34.50", "1,2500", ",250", "1,,250", "1250,000", "1.250,50", "1,250.505"]) assert.equal(parseAmountToCentavos(wrong), null, wrong);
assert.equal(parseAmountToCentavos(" 1.25 "), 125);
console.log("Money checks passed");

assert.equal(parseAmountToCentavos("90071992547409.91"), Number.MAX_SAFE_INTEGER);
assert.equal(parseAmountToCentavos("90071992547409.92"), null);
assert.equal(parseAmountToCentavos("Infinity"), null);
assert.equal(parseAmountToCentavos("1e3"), null);
assert.equal(parseAmountToCentavos("0.01"), 1);
assert.equal(formatCentavos(-125), "-₱1.25");
assert.equal(formatCentavos(Number.MAX_SAFE_INTEGER), "₱90,071,992,547,409.91");
for (let fraction = 0; fraction < 100; fraction++) {
  const text = `90071992547409.${String(fraction).padStart(2, "0")}`;
  const exact = 9007199254740900n + BigInt(fraction);
  assert.equal(parseAmountToCentavos(text), exact > BigInt(Number.MAX_SAFE_INTEGER) ? null : Number(exact));
}
assert.throws(() => formatCentavos(1.5));
assert.throws(() => formatCentavos(Infinity));
assert.equal(spendingLimitProgressPercent(0, 0), 0);
assert.equal(spendingLimitProgressPercent(1, 3), 33);
assert.equal(spendingLimitProgressPercent(2, 3), 67);
assert.equal(spendingLimitProgressPercent(300, 300), 100);
assert.equal(spendingLimitProgressPercent(301, 300), 100);
assert.equal(spendingLimitProgressPercent(Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER), 100);
assert.throws(() => spendingLimitProgressPercent(-1, 300));
assert.throws(() => spendingLimitProgressPercent(1, Number.MAX_SAFE_INTEGER + 1));
// Shares round down and never claim 100% early.
assert.deepEqual([[8774, 10000], [9999, 10000], [10000, 10000], [12000, 10000], [1, 100000], [0, 100], [5, 0]].map(([part, whole]) => percentLabel(part, whole)), ["87%", "99%", "100%", "120%", "<1%", "0%", ""]);
assert.throws(() => percentLabel(-1, 100));
assert.deepEqual([600000, 122550, 5, 0, -4500, -4550].map(shortPesos), ["₱6,000", "₱1,225.50", "₱0.05", "₱0", "-₱45", "-₱45.50"]);
// Every screen writes short amounts with this one helper.
const load = require("./load-typescript.cjs").createLoader();
for (const file of ["alkansya", "quick-adds"]) assert.equal(load(`src/lib/${file}.ts`).shortPesos, load("src/lib/money.ts").shortPesos, file);
console.log("Money boundary checks passed");
