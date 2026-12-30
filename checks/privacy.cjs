// The policy in the app and the one linked from Google Play must say the same thing.
const assert = require('node:assert/strict'), fs = require('node:fs');
const policy = require('./load-typescript.cjs').createLoader()('src/constants/privacy.ts');
// Git on Windows may write the file with other line endings. Only the words count.
const page = fs.readFileSync('PRIVACY.md', 'utf8').replace(/\r\n/g, '\n');
assert(page.startsWith('# Bulsa Privacy Policy'));
assert(page.includes(`Effective ${policy.PRIVACY_DATE}`), 'Same date');
assert(page.includes(policy.PRIVACY_CONTACT), 'Same contact');
for (const { title, text } of policy.PRIVACY_SECTIONS) assert(page.includes(`## ${title}\n\n${text}\n`), `Same text: ${title}`);
assert.equal(page.match(/^## /gm).length, policy.PRIVACY_SECTIONS.length + 1, 'No extra section');
// Every way records can leave the phone, and every kind of record, is named.
const say = title => policy.PRIVACY_SECTIONS.find(section => section.title === title).text;
for (const part of ['backup file', 'picture of a month wrap', 'hidden amounts stay hidden', 'deletes its own copy of the picture']) assert(say('When Data Leaves Your Phone').includes(part), part);
for (const part of ['quick add chips', 'no-spend days', 'payday schedule', 'patches']) assert(say('What Bulsa Stores').includes(part), part);
// Claims the policy makes about the build.
const { android } = JSON.parse(fs.readFileSync('app.json', 'utf8')).expo;
assert.equal(android.allowBackup, false, 'Policy says cloud backup is off');
console.log('Privacy policy checks passed.');
