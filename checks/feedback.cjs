// Sound and vibration feedback (src/services/feedback.ts) with the native modules replaced.
const assert = require('node:assert/strict');
const { createLoader } = require('./load-typescript.cjs');
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

(async () => {
  const calls = [];
  let modes = [], failHaptics = false, ringerNormal = true;
  const player = { volume: 1, pause() {}, seekTo: async () => calls.push('seek'), play: () => calls.push('play') };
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
    ...Object.fromEntries(['open', 'close', 'delete', 'undo', 'toggle'].map(cue => [`../../assets/sounds/${cue}.wav`, cue])),
    '../../assets/sounds/tap.wav': 'tap.wav', '../../assets/sounds/tab.wav': 'tab.wav',
    '../../assets/sounds/selection.wav': 'selection.wav', '../../assets/sounds/typing.wav': 'typing.wav',
    '../../assets/sounds/backspace.wav': 'backspace.wav',
    '../../assets/sounds/success.wav': 'success.wav', '../../assets/sounds/error.wav': 'error.wav',
    ...Object.fromEntries(['success', 'error', 'open', 'close', 'delete', 'undo', 'toggle', 'tap', 'tab', 'selection', 'typing', 'backspace'].map(cue => [`../../assets/sounds/classic/${cue}.wav`, `classic/${cue}.wav`])),
  });
  const { feedback, setFeedbackSettings, interactionSound, typingSound, withInteractionSound, preloadFeedback, previewSoundProfile } = load('src/services/feedback.ts');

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
  await wait(450); calls.length = 0; // past the 420 ms success chime
  feedback('error'); await tick(); await tick();
  assert.deepEqual(calls, ['haptic:reject', 'create:error.wav', 'seek', 'play']);
  await wait(320); calls.length = 0;
  feedback('error'); await tick(); await tick();
  assert.deepEqual(calls, ['haptic:reject', 'seek', 'play'], 'Existing player restarts; no overlap with itself');

  // Each setting is independent.
  await wait(320); calls.length = 0;
  setFeedbackSettings({ sounds: false, haptics: true });
  feedback('success'); await tick(); await tick();
  assert.deepEqual(calls, ['haptic:confirm'], 'Sounds off: vibration only');
  await wait(320); calls.length = 0;
  setFeedbackSettings({ sounds: true, haptics: false });
  feedback('success'); await tick(); await tick();
  assert.deepEqual(calls, ['seek', 'play'], 'Vibration off: sound only');

  // Android ringer on Vibrate or Silent: no sound, vibration still follows its own setting.
  await wait(320); calls.length = 0;
  setFeedbackSettings({ sounds: true, haptics: true }); ringerNormal = false;
  feedback('success'); await tick(); await tick();
  assert.deepEqual(calls, ['haptic:confirm'], 'Silent or vibrate ringer: vibration only');
  ringerNormal = true;

  // A device without vibration never breaks the app.
  await wait(320); calls.length = 0;
  setFeedbackSettings({ sounds: false, haptics: true }); failHaptics = true;
  assert.doesNotThrow(() => feedback('error')); await tick();
  calls.length = 0;
  setFeedbackSettings({ sounds: true, haptics: false, soundProfile: 'balanced' });
  typingSound('1', '12'); await tick();
  assert.deepEqual(calls, [], 'Balanced remains quiet while typing');
  const values = [];
  const toggle = withInteractionSound(value => { values.push(value); return !value; });
  assert.equal(toggle(true), false, 'The accepted handler receives its event and preserves its result');
  assert.deepEqual(values, [true], 'The handler runs exactly once');
  await tick();
  assert.deepEqual(calls, ['create:tap.wav', 'seek', 'play']);
  await wait(80); calls.length = 0;
  setFeedbackSettings({ sounds: true, haptics: false, soundProfile: 'immersive' });
  typingSound('1', '1'); await tick();
  assert.deepEqual(calls, [], 'An unchanged value is silent');
  typingSound('12', '1'); typingSound('1', '13'); await tick();
  assert.deepEqual(calls, ['create:backspace.wav', 'seek', 'play'], 'Rapid edits never queue a stale cue');
  feedback('success'); await tick();
  assert.deepEqual(calls.slice(-2), ['seek', 'play'], 'Save outcome preempts the edit cue');
  calls.length = 0;
  preloadFeedback();
  assert.deepEqual(calls, ['create:tab.wav'], 'Idle preload warms only missing common players without playing');
  setFeedbackSettings({ sounds: false, haptics: false, soundProfile: 'immersive' });
  calls.length = 0; preloadFeedback();
  assert.deepEqual(calls, [], 'Muted sessions do not preload audio');
  previewSoundProfile('immersive', false);
  await tick();
  assert.deepEqual(calls, [], 'Muted preview does not play');
  ringerNormal = false;
  previewSoundProfile('immersive', true);
  await tick();
  assert.deepEqual(calls, [], 'Preview respects the Android ringer');
  ringerNormal = true;
  setFeedbackSettings({ sounds: true, haptics: false, soundProfile: 'minimal' });
  interactionSound('open'); typingSound('1', '12');
  await tick();
  assert.deepEqual(calls, [], 'Minimal suppresses control and typing sounds');
  feedback('success'); await tick();
  assert.deepEqual(calls, ['seek', 'play'], 'Minimal still plays the confirmed-save cue');

  // Sound style: Classic plays the original files from their own players; Refined is the default.
  await wait(450); calls.length = 0;
  setFeedbackSettings({ sounds: true, haptics: false, soundProfile: 'balanced', soundStyle: 'classic' });
  interactionSound('tap'); await tick(); await tick();
  assert.deepEqual(calls, ['create:classic/tap.wav', 'seek', 'play'], 'Classic style uses the original tap sound');
  await wait(80); calls.length = 0;
  previewSoundProfile('balanced', true, 'refined'); await tick(); await tick();
  assert.deepEqual(calls, ['seek', 'play'], 'Preview plays the unsaved style (refined tap player already warm)');

  // The phone's clock is moved back an hour after a sound: the next save is still heard and felt.
  await wait(450); setFeedbackSettings({ sounds: true, haptics: true, soundProfile: 'balanced' });
  feedback('success'); await tick(); await tick(); await wait(450); calls.length = 0;
  const realNow = Date.now; Date.now = () => realNow() - 3_600_000;
  failHaptics = false; feedback('success'); await tick(); await tick(); Date.now = realNow;
  assert.deepEqual(calls, ['haptic:confirm', 'seek', 'play'], 'Moving the clock back silences nothing');
  console.log('Feedback checks passed: selection vibrates only, success/error sound and vibration, music mixing, no overlap, independent settings, ringer silent mode, failures ignored.');
})().catch(error => { console.error(error); process.exit(1); });
