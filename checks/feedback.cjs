// Sound and vibration feedback (src/services/feedback.ts) with the native modules replaced.
const assert = require('node:assert/strict');
const { createLoader } = require('./load-typescript.cjs');
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

(async () => {
  const calls = [];
  let modes = [], failHaptics = false, ringerNormal = true;
  const player = { volume: 1, seekTo: async () => calls.push('seek'), play: () => calls.push('play') };
  const haptics = {
    AndroidHaptics: { Clock_Tick: 'clock-tick', Confirm: 'confirm', Reject: 'reject' },
    NotificationFeedbackType: { Success: 'success', Error: 'error' },
    performAndroidHapticsAsync: async type => { if (failHaptics) throw new Error('No motor'); calls.push(`haptic:${type}`); },
    selectionAsync: async () => calls.push('haptic:selection'),
    notificationAsync: async type => calls.push(`haptic:${type}`),
  };
  const load = createLoader({
    'expo-audio': { setAudioModeAsync: async mode => { modes.push(mode); }, createAudioPlayer: source => { calls.push(`create:${source}`); return player; } },
    'expo-haptics': haptics,
    expo: { requireOptionalNativeModule: name => name === 'BulsaSound' ? { isRingerNormal: () => ringerNormal } : null },
    'react-native': { Platform: { OS: 'android' } },
    // Sound files are plain numbers in the app bundle; readable stand-ins here.
    '../../assets/sounds/success.wav': 'success.wav', '../../assets/sounds/error.wav': 'error.wav',
  });
  const { feedback, setFeedbackSettings } = load('src/services/feedback.ts');

  // A tab or segment change only vibrates (Android system "clock tick"); no sound.
  feedback('selection'); await tick();
  assert.deepEqual(calls, ['haptic:clock-tick']);

  // A confirmed save: confirm vibration plus the success sound, mixed with other audio.
  calls.length = 0; await wait(50);
  feedback('success'); await tick(); await tick();
  assert.deepEqual(calls, ['haptic:confirm', 'create:success.wav', 'seek', 'play']);
  assert.deepEqual(modes, [{ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false }], 'Music keeps playing; silent switch respected; no background audio');
  assert.equal(player.volume, 0.6);

  // Fast repeats are skipped, so sounds never stack.
  calls.length = 0;
  feedback('success'); await tick(); await tick();
  assert.deepEqual(calls, [], 'A repeat within the gap gives nothing');

  // The same player is reused (restarted from the start), not created again.
  await wait(260); calls.length = 0;
  feedback('error'); await tick(); await tick();
  assert.deepEqual(calls, ['haptic:reject', 'create:error.wav', 'seek', 'play']);
  await wait(260); calls.length = 0;
  feedback('error'); await tick(); await tick();
  assert.deepEqual(calls, ['haptic:reject', 'seek', 'play'], 'Existing player restarts; no overlap with itself');

  // Each setting is independent.
  await wait(260); calls.length = 0;
  setFeedbackSettings({ sounds: false, haptics: true });
  feedback('success'); await tick(); await tick();
  assert.deepEqual(calls, ['haptic:confirm'], 'Sounds off: vibration only');
  await wait(260); calls.length = 0;
  setFeedbackSettings({ sounds: true, haptics: false });
  feedback('success'); await tick(); await tick();
  assert.deepEqual(calls, ['seek', 'play'], 'Vibration off: sound only');

  // Android ringer on Vibrate or Silent: no sound, vibration still follows its own setting.
  await wait(260); calls.length = 0;
  setFeedbackSettings({ sounds: true, haptics: true }); ringerNormal = false;
  feedback('success'); await tick(); await tick();
  assert.deepEqual(calls, ['haptic:confirm'], 'Silent or vibrate ringer: vibration only');
  ringerNormal = true;

  // A device without vibration never breaks the app.
  await wait(260); calls.length = 0;
  setFeedbackSettings({ sounds: false, haptics: true }); failHaptics = true;
  assert.doesNotThrow(() => feedback('error')); await tick();
  console.log('Feedback checks passed: selection vibrates only, success/error sound and vibration, music mixing, no overlap, independent settings, ringer silent mode, failures ignored.');
})().catch(error => { console.error(error); process.exit(1); });
