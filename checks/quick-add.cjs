// Quick add: what one tap does, chip rules, the message after a save and how long Undo stays.
const assert = require('node:assert/strict');
const load = require('./load-typescript.cjs').createLoader();
const { validateQuickAdd, quickAddTap, limitsPassed, quickAddMessage, undoDuration, MAX_QUICK_ADDS } = load('src/lib/quick-adds.ts');

const chip = (name = 'Kape', more = {}) => ({ id: name, name, category: 'Food', amountCentavos: 4500, position: 0, confirmed: true, ...more });
const wallet = (id, more = {}) => ({ id, name: id, included: true, hidden: false, configured: true, balanceCentavos: 100000, ...more });
const cash = more => wallet('wallet-cash', { name: 'Cash', ...more });

// Names: trimmed, unique without caring about capitals, and up to six chips.
assert.equal(validateQuickAdd(chip('  Kape '), []).name, 'Kape');
assert.throws(() => validateQuickAdd(chip('   '), []), /name/);
assert.throws(() => validateQuickAdd(chip('K'.repeat(25)), []), /24/);
{ // A restored chip may have a longer name. Its price can change, but no other long name gets in.
  const long = { ...chip('K'.repeat(60)), id: 'restored' };
  assert.equal(validateQuickAdd({ ...long, amountCentavos: 999 }, [long]).name, long.name);
  assert.throws(() => validateQuickAdd({ ...long, name: 'K'.repeat(59) }, [long]), /24/, 'Not another long name');
  assert.throws(() => validateQuickAdd({ ...long, id: 'new' }, [long]), /24/, 'Not on another chip');
  assert.equal(validateQuickAdd(chip('e\u0301'.repeat(24)), []).name, '\u00e9'.repeat(24), 'An accented letter counts once, as in the records');
}
assert.throws(() => validateQuickAdd(chip(' kApE ', { id: 'new' }), [chip()]), /already/);
assert.throws(() => validateQuickAdd(chip('PIN\u0303A', { id: 'new' }), [chip('piña')]), /already/, 'Two ways to type ñ are one name');
assert.equal(validateQuickAdd(chip('KAPE', { id: 'Kape' }), [chip()]).name, 'KAPE', 'A chip never clashes with itself');
const full = ['a', 'b', 'c', 'd', 'e', 'f'].map(name => chip(name));
assert.equal(MAX_QUICK_ADDS, 6);
assert.equal(validateQuickAdd(chip('f'), full.slice(0, 5)).name, 'f');
assert.throws(() => validateQuickAdd(chip('g'), full), /6/);
assert.equal(validateQuickAdd({ ...full[5], name: 'z' }, full).name, 'z', 'Six chips can still be changed');
for (const amountCentavos of [0, -1, 1.5, NaN, Number.MAX_SAFE_INTEGER + 1]) assert.throws(() => validateQuickAdd(chip('x', { amountCentavos }), []), /price/);
assert.throws(() => validateQuickAdd(chip('x', { category: ' ' }), []), /category/);

const tap = (more = {}) => quickAddTap({ chip: chip(), recordId: 'entry-1', today: '2026-12-31', wallets: [cash()], lastExpenseWalletId: undefined, choices: [], ...more });

// The everyday tap: this exact expense, from the last wallet or Cash.
assert.deepEqual(tap(), { kind: 'save', walletName: 'Cash', record: { id: 'entry-1', type: 'expense', amountCentavos: 4500, category: 'Food', date: '2026-12-31', paymentMethod: 'Not specified', note: 'Kape', walletId: 'wallet-cash' } });
load('src/lib/validation.ts').validateTransaction(tap().record);
const from = (wallets, lastExpenseWalletId = 'maya') => tap({ wallets, lastExpenseWalletId });
assert.equal(from([cash(), wallet('maya')]).record.walletId, 'maya');
assert.equal(from([cash(), wallet('maya')], '').record.walletId, 'wallet-cash');
assert.equal(from([cash(), wallet('maya', { hidden: true })]).record.walletId, 'wallet-cash');
assert.equal(from([cash()]).record.walletId, 'wallet-cash', 'A deleted wallet');
assert.equal(from([cash(), wallet('maya', { configured: false })]).record.walletId, 'wallet-cash');

// No wallet with a starting balance: set one up, before any other question.
assert.deepEqual(tap({ wallets: [cash({ configured: false }), wallet('maya', { configured: false })], chip: chip('Jeep', { confirmed: false }) }), { kind: 'set-up-wallet', walletId: 'wallet-cash' });
assert.deepEqual(tap({ wallets: [cash({ hidden: true }), wallet('maya', { configured: false })] }), { kind: 'set-up-wallet', walletId: 'maya' });
assert.deepEqual(tap({ wallets: [] }), { kind: 'set-up-wallet', walletId: null });
// Money sits elsewhere, but Bulsa was not told to use that wallet: let the user pick it.
for (const more of [{ configured: false }, { hidden: true }]) assert.deepEqual(from([cash(more), wallet('gcash')], ''),
  { kind: 'open-form', reason: 'choose-wallet', amountCentavos: 4500, category: 'Food', note: 'Kape', walletId: null });

// Category: follows a rename, asks after a deletion.
const renamed = { id: 'c', kind: 'expense', name: 'Drinks', previousNames: '["Coffee","Cafe"]' };
assert.equal(tap({ chip: chip('Kape', { category: 'Coffee' }), choices: [renamed] }).record.category, 'Drinks');
assert.equal(tap({ chip: chip('Kape', { category: 'Drinks' }), choices: [renamed] }).record.category, 'Drinks');
assert.equal(tap({ chip: chip('Kape', { category: 'Coffee' }), choices: [renamed, { id: 'n', kind: 'expense', name: 'Coffee' }] }).record.category, 'Coffee', 'A category with the same name wins');
assert.deepEqual(tap({ chip: chip('Kape', { category: 'Coffee' }) }), { kind: 'choose-category' });
assert.deepEqual(tap({ chip: chip('Kape', { category: 'Tips' }), choices: [{ id: 'i', kind: 'income', name: 'Tips' }] }), { kind: 'choose-category' }, 'An income category is not one');

// A starter asks for its price once. After that, the exact balance is enough and a centavo less is not.
assert.deepEqual(tap({ chip: chip('Jeep', { confirmed: false, amountCentavos: 1300 }) }), { kind: 'ask-price', suggestedCentavos: 1300 });
assert.equal(tap({ wallets: [cash({ balanceCentavos: 4500 })] }).kind, 'save');
for (const balanceCentavos of [4499, 0, -100]) assert.deepEqual(tap({ wallets: [cash({ balanceCentavos }), wallet('maya')] }),
  { kind: 'open-form', reason: 'not-enough', amountCentavos: 4500, category: 'Food', note: 'Kape', walletId: 'wallet-cash' });

// Limits passed, from the records with this expense in them.
const spent = (id, amountCentavos, date, category = 'Food') => ({ id, type: 'expense', amountCentavos, category, date, paymentMethod: 'Cash', walletId: 'w' });
const data = (...transactions) => ({ wallets: [], transfers: [], changes: [], transactions });
const rule = (cadence, limitCentavos, more = {}) => ({ id: 'r', cadence, startDate: '2026-12-01', endDate: null, limitCentavos, allocations: '[]', ...more });
const none = { rules: [], periods: [], monthlyLimitCentavos: null, monthlyAllocations: [] };
const kape = spent('k', 4500, '2026-12-31');
const passed = (records, limits) => limitsPassed(data(...records), kape, { ...none, ...limits });
assert.deepEqual(passed([kape], {}), []);
assert.deepEqual(passed([kape], { rules: [rule('Daily', 4500)] }), [], 'At the limit is not over');
assert.deepEqual(passed([kape, spent('a', 1000, '2026-12-28')], { rules: [rule('Weekly', 5000)] }), [{ name: 'your weekly limit', overCentavos: 500 }]);
assert.deepEqual(passed([kape, spent('a', 1000, '2026-12-27')], { rules: [rule('Weekly', 5000)] }), [], 'Sunday was last week');
assert.deepEqual(passed([kape, spent('a', 1000, '2026-12-01')], { monthlyLimitCentavos: 5000 }), [{ name: 'your monthly limit', overCentavos: 500 }]);
assert.deepEqual(passed([kape], { rules: [rule('Custom', 4000, { endDate: '2027-01-05' })] }), [{ name: 'your custom limit', overCentavos: 500 }]);
assert.deepEqual(passed([kape], { periods: [{ id: 'p', title: 'Baguio', startDate: '2026-12-30', endDate: '2027-01-02', limitCentavos: 4000 }] }), [{ name: 'Baguio', overCentavos: 500 }]);
const food = '[{"category":"Food","limitCentavos":4000}]';
assert.deepEqual(passed([kape, spent('a', 500, '2026-12-30'), spent('b', 9000, '2026-12-30', 'Bills')], { rules: [rule('Monthly', 100000, { allocations: food })] }), [{ name: 'Food', overCentavos: 1000 }]);
assert.deepEqual(passed([kape, spent('b', 9000, '2026-12-30', 'Bills')], { monthlyLimitCentavos: 10000, monthlyAllocations: [{ category: 'Food', limitCentavos: 4000 }] }),
  [{ name: 'your monthly limit', overCentavos: 3500 }, { name: 'Food', overCentavos: 500 }]);
assert.deepEqual(limitsPassed(data(kape), kape, { ...none, monthlyLimitCentavos: 10000, monthlyAllocations: [{ category: 'Meals', limitCentavos: 4000 }], renames: new Map([['Food', 'Meals']]) }), [{ name: 'Meals', overCentavos: 500 }]);
assert.deepEqual(passed([kape], { rules: [rule('Daily', 4000, { allocations: 'broken' })] }), [{ name: 'your daily limit', overCentavos: 500 }], 'A broken category list never loses the message');

// The message names the wallet. Hidden money shows no digit at all.
const message = more => quickAddMessage({ record: kape, name: 'Kape', walletName: 'Cash', hidden: false, passed: [], ...more });
assert.equal(message(), 'Kape ₱45 saved to Cash.');
assert.equal(message({ record: spent('k', 123456, '2026-12-31') }), 'Kape ₱1,234.56 saved to Cash.');
const over = [{ name: 'your weekly limit', overCentavos: 12000 }, { name: 'Food', overCentavos: 2050 }];
assert.equal(message({ passed: over.slice(0, 1) }), 'Kape ₱45 saved to Cash. ₱120 over your weekly limit.');
assert.equal(message({ passed: over }), 'Kape ₱45 saved to Cash. ₱120 over your weekly limit and ₱20.50 over Food.');
assert.equal(message({ passed: over, hidden: true }), 'Kape saved to Cash. Over your weekly limit and Food.');
assert.doesNotMatch(message({ passed: over, hidden: true }), /[\d₱]/);

// Undo stays 5 seconds, or longer when the phone asks. A shorter or odd answer changes nothing.
assert.equal(undoDuration(), 5000); assert.equal(undoDuration(30000), 30000);
for (const odd of [0, 1000, -1, NaN, Infinity, null]) assert.equal(undoDuration(odd), 5000);
console.log('Quick add checks passed: names, taps, wallets, categories, limits, messages and Undo time.');
