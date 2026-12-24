// Backup reminder dates, App Lock timing and what the lock does with each answer from the phone.
const assert = require('node:assert/strict');
const { createLoader } = require('./load-typescript.cjs');
const load = createLoader();
const { backupReminderDue: due, snoozeDate } = load('src/lib/backup-reminder.ts');
const { shouldLock } = load('src/lib/app-lock.ts');

const today = '2026-12-24', records = 10;
assert.equal(due({ records: 9, today }), false, 'Too few records to nag about');
assert.equal(due({ records, today }), true, 'Never backed up');
assert.equal(due({ records, today, lastBackupDate: '2026-11-25' }), false, '29 days');
assert.equal(due({ records, today, lastBackupDate: '2026-11-24' }), true, '30 days');
assert.equal(snoozeDate(today), '2026-12-31');
assert.equal(snoozeDate('2026-12-28'), '2027-01-04');
assert.equal(due({ records, today, backupReminderAfter: '2026-12-31' }), false, 'Snoozed');
assert.equal(due({ records, today: '2026-12-31', backupReminderAfter: '2026-12-31' }), true, 'Snooze over');
assert.equal(due({ records, today, backupReminderAfter: '2027-06-01' }), true, 'A clock moved back cannot silence it');
assert.equal(due({ records, today, lastBackupDate: '2027-06-01' }), true, 'Nor can a future backup date');

assert.equal(shouldLock(null, 5), false, 'Never left');
assert.equal(shouldLock(1_000, 30_999), false, 'A quick file picker');
assert.equal(shouldLock(1_000, 31_000), true);
assert.equal(shouldLock(1_000, 500), true, 'Clock moved back');

(async () => {
  let level = 1, answer = { success: true }, prompts = 0, asked = '';
  const hidden = [];
  const lock = createLoader({
    expo: { requireOptionalNativeModule: () => ({ setHidden: async value => { hidden.push(value); if (value === 'fail') throw Error('native'); } }) },
    'react-native': { Platform: { OS: 'android' } },
    'expo-local-authentication': {
      SecurityLevel: { NONE: 0 },
      getEnrolledLevelAsync: async () => { if (level instanceof Error) throw level; return level; },
      authenticateAsync: async options => { prompts++; asked = options.promptMessage; if (answer instanceof Error) throw answer; return answer; },
    },
  })('src/services/app-lock.ts');
  assert.equal(await lock.unlock(), true); assert.equal(asked, 'Unlock Bulsa');
  assert.equal(await lock.unlock('Turn off App Lock'), true); assert.equal(asked, 'Turn off App Lock');
  await lock.hideFromRecents(true); await lock.hideFromRecents(false); await lock.hideFromRecents('fail'); assert.deepEqual(hidden, [true, false, 'fail'], 'A native failure never stops the app');
  answer = { success: false, error: 'user_cancel' }; assert.equal(await lock.unlock(), false, 'Cancel stays locked');
  answer = Error('native'); assert.equal(await lock.unlock(), false, 'An error stays locked');
  level = Error('native'); assert.equal(await lock.unlock(), false, 'An unreadable level stays locked');
  assert.equal(await lock.canLock(), false);
  level = 0; prompts = 0; assert.equal(await lock.unlock(), true, 'No screen lock left on the phone: open'); assert.equal(prompts, 0);
  assert.equal(await lock.canLock(), false, 'App Lock cannot be turned on without a screen lock');
  console.log('Safety feature checks passed: backup reminder, lock timing and unlock answers.');
})().catch(error => { console.error(error); process.exitCode = 1; });
