import { requireOptionalNativeModule } from 'expo';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import type { SoundProfile } from '../lib/preferences';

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
export type InteractionSound =
  | 'tap' | 'tab' | 'selection' | 'toggle' | 'open' | 'close'
  | 'delete' | 'undo' | 'typing' | 'backspace';
type SoundKind = InteractionSound | 'success' | 'error';

const SOUNDS = {
  success: { source: require('../../assets/sounds/success.wav'), duration: 270 },
  error: { source: require('../../assets/sounds/error.wav'), duration: 300 },
  open: { source: require('../../assets/sounds/open.wav'), duration: 110 },
  close: { source: require('../../assets/sounds/close.wav'), duration: 110 },
  delete: { source: require('../../assets/sounds/delete.wav'), duration: 90 },
  undo: { source: require('../../assets/sounds/undo.wav'), duration: 100 },
  toggle: { source: require('../../assets/sounds/toggle.wav'), duration: 65 },
  tap: { source: require('../../assets/sounds/tap.wav'), duration: 65 },
  tab: { source: require('../../assets/sounds/tab.wav'), duration: 80 },
  selection: { source: require('../../assets/sounds/selection.wav'), duration: 70 },
  typing: { source: require('../../assets/sounds/typing.wav'), duration: 45 },
  backspace: { source: require('../../assets/sounds/backspace.wav'), duration: 50 },
} satisfies Record<SoundKind, { source: number; duration: number }>;
const HAPTIC_GAP_MS = 40;
const VOLUME = 0.6;

let settings: { sounds: boolean; haptics: boolean; soundProfile?: SoundProfile } = { sounds: true, haptics: true };
let active: { outcome: boolean; until: number; player?: AudioPlayer } | undefined;
let lastHaptic = 0;
let audioMode: Promise<unknown> | null = null;
const players: Partial<Record<SoundKind, AudioPlayer>> = {};
const ringer = Platform.OS === 'android' ? requireOptionalNativeModule<{ isRingerNormal(): boolean }>('BulsaSound') : null;
function ringerAllowsSound() {
  try { return ringer ? ringer.isRingerNormal() : true; } catch { return true; }
}

/** Called when the saved settings load or change. */
export function setFeedbackSettings(next: typeof settings) {
  settings = next;
  if (!next.sounds) {
    try { active?.player?.pause(); } catch { /* audio unavailable */ }
    active = undefined;
  }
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

function soundAllowed(enabled = settings.sounds) {
  return enabled && Platform.OS !== 'web' && ringerAllowsSound();
}

function getPlayer(kind: SoundKind) {
  const existing = players[kind];
  if (existing) return existing;
  const player = createAudioPlayer(SOUNDS[kind].source);
  player.volume = VOLUME;
  players[kind] = player;
  return player;
}

export function preloadFeedback() {
  if (!soundAllowed()) return;
  const common: SoundKind[] = settings.soundProfile && settings.soundProfile !== 'minimal'
    ? ['tap', 'tab', 'success'] : ['success'];
  try {
    for (const kind of common) getPlayer(kind);
  } catch { /* preload is optional; playback can retry */ }
}

function play(kind: SoundKind, previewEnabled?: boolean) {
  if (!soundAllowed(previewEnabled)) return;
  const outcome = previewEnabled === undefined && (kind === 'success' || kind === 'error');
  if (active && Date.now() < active.until && (!outcome || active.outcome)) return;

  const previous = active?.player;
  const cue = SOUNDS[kind];
  const request: NonNullable<typeof active> = { outcome, until: Infinity };
  active = request;
  void (async () => {
    try {
      previous?.pause();
      audioMode ??= setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false })
        .catch(error => { audioMode = null; throw error; });
      await audioMode;
      if (request !== active || !soundAllowed(previewEnabled)) return;
      const player = getPlayer(kind);
      request.player = player;
      await player.seekTo(0);
      if (request !== active || !soundAllowed(previewEnabled)) return;
      player.play();
    } catch { /* audio unavailable */ }
    finally { request.until = Date.now() + cue.duration; }
  })();
}

export function interactionSound(kind: InteractionSound) {
  const profile = settings.soundProfile ?? 'minimal';
  if (profile === 'minimal' || (profile === 'balanced' && (kind === 'typing' || kind === 'backspace'))) return;
  play(kind);
}

export function withInteractionSound<Args extends unknown[], Result>(
  action: (...args: Args) => Result,
  cue: InteractionSound = 'tap',
) {
  return (...args: Args) => {
    interactionSound(cue);
    return action(...args);
  };
}

export function previewSoundProfile(profile: SoundProfile, sounds: boolean) {
  play(profile === 'minimal' ? 'success' : profile === 'balanced' ? 'tap' : 'typing', sounds);
}

export function typingSound(previous: string | undefined, next: string) {
  if (previous !== next) interactionSound(previous && next.length < previous.length ? 'backspace' : 'typing');
}

/** Gives feedback for a choice, confirmed save or failure. */
export function feedback(kind: FeedbackKind, selectionSound: 'selection' | 'tab' = 'selection') {
  vibrate(kind);
  if (kind === 'selection') interactionSound(selectionSound);
  else play(kind);
}
