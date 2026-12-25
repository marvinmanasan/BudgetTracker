import { useEffect, useSyncExternalStore } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MESSAGE_SHADOW, messageColors } from '../constants/raised';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { BulsaSymbol } from './bulsa-symbol';
import { Icons } from './bulsa-ui';
import { feedback, withInteractionSound } from '../services/feedback';

// A short "Saved" message after a save, shown on the screen the user returns to.
// One message at a time; it hides by itself after a few seconds or when tapped.
// Hosted once in the root layout, above every screen.
const SHOW_MS = 3500;
// A new object per message, so showing the same text twice restarts the timer.
let current = { text: '', at: 0 };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(listener => listener());

// Shown only after a save is confirmed, so the success sound and vibration go with it.
export function showSavedMessage(text: string) { current = { text, at: Date.now() }; emit(); feedback('success'); }
export function hideSavedMessage() { current = { text: '', at: Date.now() }; emit(); }
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const snapshot = () => current;

// Height of the tab bar, with the phone's own bar. It grows to two rows with large text.
let tabBarHeight = 0;
const heightListeners = new Set<() => void>();
/** Called by the tab bar, so a message always shows above it. */
export function liftSavedMessage(height: number) {
  if (height === tabBarHeight) return;
  tabBarHeight = height;
  heightListeners.forEach(listener => listener());
}
const subscribeHeight = (listener: () => void) => { heightListeners.add(listener); return () => { heightListeners.delete(listener); }; };
const readHeight = () => tabBarHeight;

export function SavedToastHost() {
  const shown = useSyncExternalStore(subscribe, snapshot, snapshot);
  const text = shown.text;
  const barHeight = useSyncExternalStore(subscribeHeight, readHeight, readHeight);
  const { colors: C, dark } = useBulsaTheme();
  const message = messageColors(C, dark);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!text) return;
    const timer = setTimeout(() => { if (current === shown) hideSavedMessage(); }, SHOW_MS);
    return () => clearTimeout(timer);
  }, [shown, text]);
  // Sits above the tab bar and above pinned bottom buttons (about 88 dp), never covering them.
  return <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: Math.max(insets.bottom + 96, barHeight + 12), alignItems: 'center' }}>
    {!!text && <Animated.View key={shown.at} entering={FadeInDown.duration(180)} exiting={FadeOut.duration(140)}>
    <Pressable accessibilityRole="button" accessibilityLabel={`${text} Dismiss.`} accessibilityLiveRegion="polite" onPress={withInteractionSound(hideSavedMessage, 'close')}
      style={{ maxWidth: 520, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 16, backgroundColor: message.face, boxShadow: MESSAGE_SHADOW }}>
      <BulsaSymbol name={Icons.check} size={18} tintColor={message.ink} accessible={false} />
      <Text style={{ flexShrink: 1, color: message.ink, fontSize: 14, lineHeight: 20, fontWeight: '500' }}>{text}</Text>
    </Pressable>
    </Animated.View>}
  </View>;
}
