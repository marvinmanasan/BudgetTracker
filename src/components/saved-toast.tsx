import { useEffect, useSyncExternalStore } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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

export function SavedToastHost() {
  const shown = useSyncExternalStore(subscribe, snapshot, snapshot);
  const text = shown.text;
  const { colors: C } = useBulsaTheme();
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!text) return;
    const timer = setTimeout(() => { if (current === shown) hideSavedMessage(); }, SHOW_MS);
    return () => clearTimeout(timer);
  }, [shown, text]);
  // Sits above the tab bar and above pinned bottom buttons (about 88 dp), never covering them.
  return <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 96, alignItems: 'center' }}>
    {!!text && <Animated.View key={shown.at} entering={FadeInDown.duration(180)} exiting={FadeOut.duration(140)}>
    <Pressable accessibilityRole="button" accessibilityLabel={`${text} Dismiss.`} accessibilityLiveRegion="polite" onPress={withInteractionSound(hideSavedMessage, 'close')}
      style={{ maxWidth: 520, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 16, backgroundColor: C.summary, elevation: 6, shadowColor: 'black', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } }}>
      <BulsaSymbol name={Icons.check} size={18} tintColor={C.onSummary} accessible={false} />
      <Text style={{ flexShrink: 1, color: C.onSummary, fontSize: 15, lineHeight: 22, fontWeight: '500' }}>{text}</Text>
    </Pressable>
    </Animated.View>}
  </View>;
}
