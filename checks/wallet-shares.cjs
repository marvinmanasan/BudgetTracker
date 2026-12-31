// The wallet bar on the Total Budget card: which wallets it names, their shares, and colors that stay.
const assert = require('node:assert/strict');
const { createLoader } = require('./load-typescript.cjs');
const { walletShares } = createLoader()('src/lib/wallet-shares.ts');

const w = (id, balanceCentavos, more = {}) => ({ id: id === 'cash' ? 'wallet-cash' : id, name: id[0].toUpperCase() + id.slice(1), included: true, hidden: false, configured: true, balanceCentavos, ...more });
const names = shares => shares.map(share => share.name), percents = shares => shares.map(share => share.percent), tones = shares => Object.fromEntries(shares.map(share => [share.name, share.tone]));

assert.deepEqual(walletShares([]), []);
assert.deepEqual(walletShares([w('cash', 0), w('a', -500)]), [], 'Nothing above zero: no bar');
const three = walletShares([w('cash', 342000), w('savings', 1864000), w('ewallet', 280000)]);
assert.deepEqual(percents(three), [14, 75, 11]);
assert.deepEqual(three.map(share => share.tone), ['cash', 'savings', 'ewallet']);

// One wallet with everything; below zero and not included count for nothing; a hidden wallet is in the total.
assert.deepEqual(walletShares([w('cash', 0), w('bank', 100)]).map(({ name, percent }) => [name, percent]), [['Bank', 100]]);
assert.deepEqual(percents(walletShares([w('cash', 100), w('debt', -900), w('coins', 900, { included: false }), w('bank', 100, { hidden: true })])), [50, 50]);

// At most three names. Cash is always one of them, in wallet order, and the rest are Other, last.
const six = [w('cash', 100), w('a', 200), w('b', 5000), w('c', 300), w('d', 4000), w('e', 400)];
assert.deepEqual(names(walletShares(six)), ['Cash', 'B', 'D', 'Other']);
assert.equal(walletShares(six).at(-1).tone, 'other');
assert.deepEqual(names(walletShares(six.slice(1))), ['B', 'D', 'E', 'Other'], 'Without Cash there are three others');
assert.deepEqual(tones(walletShares(six.slice(1))), { B: 'savings', D: 'ewallet', E: 'cash', Other: 'other' });
assert.equal(new Set(walletShares([...six, w('other', 9000)]).map(share => share.id)).size, 4, 'A wallet named Other is not mixed up with the rest');

// Two wallets that pass each other in size keep their places and colors.
const before = walletShares([w('cash', 10), w('a', 500), w('b', 400)]), after = walletShares([w('cash', 10), w('a', 400), w('b', 500)]);
assert.deepEqual(tones(before), tones(after)); assert.deepEqual(names(before), names(after));

// A tiny wallet still has a piece, and every bar adds up to exactly 100.
assert.deepEqual(percents(walletShares([w('cash', 1), w('bank', 100000000)])), [1, 99]);
for (let seed = 1; seed < 400; seed++) {
  const list = Array.from({ length: 1 + seed % 7 }, (_, at) => w(at ? `w${at}` : 'cash', (seed * 7919 * (at + 1) ** 5) % 1000003 - (at % 3 === 2 ? 90000 : 0)));
  const shares = walletShares(list); if (!shares.length) continue;
  assert.equal(percents(shares).reduce((a, b) => a + b, 0), 100, JSON.stringify(percents(shares)));
  assert(shares.every(share => Number.isInteger(share.percent) && share.percent >= 1)); assert(shares.length <= 4);
}
assert.equal(percents(walletShares([w('cash', Number.MAX_SAFE_INTEGER), w('bank', Number.MAX_SAFE_INTEGER)])).join(), '50,50');
console.log('Wallet share checks passed: names, order, whole percents that add up to 100, and colors that stay.');
