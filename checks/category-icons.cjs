// Custom category icons, backup v6 and remembered wallets (2026-12 redesign foundation).
const assert = require('node:assert/strict');
const load = require('./load-typescript.cjs').createLoader();
const icons = load('src/lib/category-icons.ts');
const androidSymbols = require('../node_modules/expo-symbols/src/android/symbols.json');

// The 20 earlier ready-made icons still work for saved categories: unique ids, valid Android names.
assert.equal(icons.CUSTOM_CATEGORY_ICONS.length, 20);
assert.equal(new Set(icons.CUSTOM_CATEGORY_ICONS.map(icon => icon.id)).size, 20);
for (const icon of icons.CUSTOM_CATEGORY_ICONS) assert(icon.symbol.android in androidSymbols, `Android symbol missing: ${icon.symbol.android}`);
assert(icons.TAG_SYMBOL.android in androidSymbols);
assert(icons.isCategoryIconId('coffee'));
assert(!icons.isCategoryIconId('rocket'));
assert(!icons.isCategoryIconId(null));

// Presets keep fixed icons; custom names use their chosen icon, else the tag.
assert.equal(icons.categorySymbol('Food').android, 'restaurant');
assert.equal(icons.categorySymbol(' food ').android, 'restaurant');
const custom = new Map([['badminton', 'sports'], ['mobile data', null]]);
assert.equal(icons.categorySymbol('Badminton', custom).android, 'sports_tennis');
assert.equal(icons.categorySymbol('Mobile Data', custom).android, 'sell');
assert.equal(icons.categorySymbol('Unknown').android, 'sell');

// Emoji: every single code point Unicode calls an emoji is accepted, except digits, # and *,
// skin tones and flag letters, which are only parts of an emoji.
for (let code = 0x80; code < 0x1fb00; code++) {
  if (code >= 0xd800 && code < 0xe000) continue;
  const char = String.fromCodePoint(code);
  const part = (code >= 0x1f3fb && code <= 0x1f3ff) || (code >= 0x1f1e6 && code <= 0x1f1ff);
  if (/\p{Emoji}/u.test(char)) assert.equal(icons.isEmoji(char), !part, `U+${code.toString(16)}`);
  else if (code < 0x1f000) assert(!icons.isEmoji(char), `U+${code.toString(16)} is not an emoji`);
}
const joined = ['❤️', '✈️', '👍🏽', '👨‍👩‍👧‍👦', '👩🏽‍💻', '❤️‍🔥', '🏳️‍🌈', '🏴‍☠️', '🇵🇭', '🏴󠁧󠁢󠁥󠁮󠁧󠁿', '1️⃣', '#️⃣', '👩🏻‍❤️‍💋‍👨🏿'];
for (const emoji of joined) assert(icons.isEmoji(emoji), emoji);
for (const bad of ['', ' ', 'a', '1', '#', ':)', '🛒🛒', '🛒a', ' 🛒', '🛒 ', '🇵', '\u200d', '\ufe0f', '🏽', null, 7, '👨' + '\u200d👨'.repeat(20)]) assert(!icons.isEmoji(bad), String(bad));
assert(icons.isCategoryIcon('🛒') && icons.isCategoryIcon('coffee') && !icons.isCategoryIcon('rocket') && !icons.isCategoryIcon(null));

// Typing: a new emoji replaces the old one from either side; letters change nothing; emptying clears.
const pick = (text, current) => { const { emoji, rejected } = icons.pickEmoji(text, current); return [emoji, rejected]; };
assert.deepEqual(pick('🛒', null), ['🛒', false]);
assert.deepEqual(pick('🛒🐶', '🛒'), ['🐶', false]);
assert.deepEqual(pick('🐶🛒', '🛒'), ['🐶', false]);
assert.deepEqual(pick('🛒🛒', '🛒'), ['🛒', false]);
assert.deepEqual(pick('🛒🐶👩🏽‍💻', null), ['👩🏽‍💻', false]);
assert.deepEqual(pick('🛒x', '🛒'), ['🛒', true]);
assert.deepEqual(pick('x', '🛒'), ['🛒', true]);
assert.deepEqual(pick('12', null), [null, true]);
assert.deepEqual(pick('', '🛒'), [null, false]);
assert.deepEqual(pick(' ', null), [null, false]);

// Display: an emoji is carried to BulsaSymbol, earlier icons keep their symbol, unknown gives the tag.
assert.equal(icons.categorySymbol('Pets', new Map([['pets', '🐶']])).emoji, '🐶');
assert.equal(icons.categorySymbol('Food', new Map([['food', '🐶']])).emoji, undefined, 'Presets stay fixed');
assert.equal(icons.savedIconSymbol('coffee').android, 'local_cafe');
assert.deepEqual(icons.savedIconSymbol('rocket'), icons.TAG_SYMBOL);

// Backup: version 6 carries icon; version 5 files load with icon null; a bad icon is rejected.
const backup = load('src/lib/backup.ts');
const base = { format: 'bulsa-financial-backup', createdAt: '2026-12-11T00:00:00.000Z', tables: Object.fromEntries(Object.keys(backup.backupColumns).filter(table => !['quick_adds', 'no_spend_days', 'earned_patches', 'payday', 'bills', 'bill_months', 'low_amounts', 'day_amounts'].includes(table)).map(table => [table, []])) };
const v6 = JSON.parse(JSON.stringify({ ...base, version: 6 }));
v6.tables.custom_choices = [{ id: 'c1', kind: 'expense', name: 'Badminton', nameKey: 'badminton', icon: 'sports' }];
assert.equal(backup.validateBackup(v6).tables.custom_choices[0].icon, 'sports');
const v5 = JSON.parse(JSON.stringify({ ...base, version: 5 }));
v5.tables.custom_choices = [{ id: 'c1', kind: 'expense', name: 'Badminton', nameKey: 'badminton' }];
const upgraded = backup.validateBackup(v5);
assert.equal(upgraded.version, 11);
assert.equal(upgraded.tables.custom_choices[0].icon, null, 'Older backups restore with the tag icon');
const withEmoji = JSON.parse(JSON.stringify(v6)); withEmoji.tables.custom_choices[0].icon = '👩🏽‍💻';
assert.equal(backup.validateBackup(JSON.parse(JSON.stringify(withEmoji))).tables.custom_choices[0].icon, '👩🏽‍💻', 'An emoji survives a backup file');
withEmoji.tables.custom_choices[0].icon = '🛒🛒';
assert.throws(() => backup.validateBackup(withEmoji), /not a valid/);
const bad = JSON.parse(JSON.stringify(v6)); bad.tables.custom_choices[0].icon = 'rocket';
assert.throws(() => backup.validateBackup(bad), /not a valid/);
const sneaky = JSON.parse(JSON.stringify(v5)); sneaky.tables.custom_choices[0].icon = 'sports';
assert.throws(() => backup.validateBackup(sneaky), /not a valid/, 'A version 5 backup cannot carry the version 6 column');

// Remembered wallets are optional strings.
const prefs = load('src/lib/preferences.ts');
const ok = { ...prefs.DEFAULT_PREFERENCES, lastExpenseWalletId: 'wallet-cash', lastTransferFromId: 'a', lastTransferToId: 'b' };
prefs.validatePreferences(ok);
assert.throws(() => prefs.validatePreferences({ ...prefs.DEFAULT_PREFERENCES, lastIncomeWalletId: '' }), /remembered wallet/);
assert.throws(() => prefs.validatePreferences({ ...prefs.DEFAULT_PREFERENCES, lastTransferToId: 7 }), /remembered wallet/);



// Object.prototype names never resolve as presets.
for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) assert.equal(icons.categorySymbol(name).android, 'sell', `${name} uses the tag icon`);
console.log('Category icon checks passed: 20 earlier icons, emoji rules and typing, preset/custom/tag lookup, prototype-safe names, backup v6 with v5 upgrade and bad-icon rejection, remembered wallet validation.');
