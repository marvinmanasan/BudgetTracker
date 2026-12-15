import { requireOptionalNativeModule } from 'expo';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

// Short sound and vibration feedback for taps, saves and errors.
// - Sounds and vibration each follow their own setting (Settings → Sound and Vibration).
// - Sounds mix with other apps' music instead of pausing it, never play in the background,
//   and follow the iPhone silent switch. On Android they play only when the ringer is on
//   Sound (not Vibrate or Silent), read by the app's own BulsaSound module; Expo Go lacks that
//   module, so there they follow the media volume only.
// - Android vibration uses the system's own feedback patterns, which follow the phone's
//   "touch feedback" setting and need no extra permission.
// - Nothing here can block or break the app: every failure (no vibration motor, audio busy,
//   unsupported device) is ignored and the app works as before.
export type FeedbackKind = 'selection' | 'success' | 'error';
type SoundKind = Exclude<FeedbackKind, 'selection'>;

const SOURCES: Record<SoundKind, number> = {
  success: require('../../assets/sounds/success.wav'),
  error: require('../../assets/sounds/error.wav'),
};
// Repeated feedback within these gaps is skipped, so fast taps never stack sounds or buzzes.
const SOUND_GAP_MS = 250;
const HAPTIC_GAP_MS = 40;
const VOLUME = 0.6;

let settings = { sounds: true, haptics: true };
let lastSound = 0;
let lastHaptic = 0;
let audioMode: Promise<unknown> | null = null;
const players: Partial<Record<SoundKind, AudioPlayer>> = {};
const ringer = Platform.OS === 'android' ? requireOptionalNativeModule<{ isRingerNormal(): boolean }>('BulsaSound') : null;
function ringerAllowsSound() {
  try { return ringer ? ringer.isRingerNormal() : true; } catch { return true; }
}

/** Called when the saved settings load or change. */
export function setFeedbackSettings(next: { sounds: boolean; haptics: boolean }) {
  settings = { sounds: next.sounds, haptics: next.haptics };
}

function vibrate(kind: FeedbackKind) {
  if (!settings.haptics || Platform.OS === 'web') return;
  const now = Date.now();
  if (now - lastHaptic < HAPTIC_GAP_MS) return;
  lastHaptic = now;
  try {
    const run = Platform.OS === 'android'
      ? Haptics.performAndroidHapticsAsync(kind === 'selection' ? Haptics.AndroidHaptics.Clock_Tick
        : kind === 'success' ? Haptics.AndroidHaptics.Confirm : Haptics.AndroidHaptics.Reject)
      : kind === 'selection' ? Haptics.selectionAsync()
        : Haptics.notificationAsync(kind === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
    void run.catch(() => {});
  } catch { /* no vibration on this device */ }
}

function play(kind: SoundKind) {
  if (!settings.sounds || Platform.OS === 'web' || !ringerAllowsSound()) return;
  const now = Date.now();
  if (now - lastSound < SOUND_GAP_MS) return;
  lastSound = now;
  audioMode ??= setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false }).catch(() => {});
  void audioMode.then(() => {
    try {
      let player = players[kind];
      if (!player) { player = createAudioPlayer(SOURCES[kind]); player.volume = VOLUME; players[kind] = player; }
      // One player per sound, restarted from the beginning: a sound never overlaps itself.
      const ready = player;
      void ready.seekTo(0).catch(() => {}).then(() => ready.play());
    } catch { /* audio unavailable */ }
  });
}

/** Gives feedback for a tap on a choice (selection), a confirmed save (success) or a failure (error). */
export function feedback(kind: FeedbackKind) {
  vibrate(kind);
  // Choices only vibrate: a sound on every tap would quickly become tiring.
  if (kind !== 'selection') play(kind);
}
