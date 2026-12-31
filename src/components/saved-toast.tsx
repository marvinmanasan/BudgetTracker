import { useEffect, useSyncExternalStore } from 'react';
import { Pressable, Text, View } from 'react-native';
import { FLOAT_SHADOW, messageColors } from '../constants/raised';
import { useMoneyHidden } from '../hooks/money-privacy';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { useMessageBottom } from '../hooks/use-tab-bar-space';
import { BulsaSymbol } from './bulsa-symbol';
import { Icons } from './bulsa-ui';
import { MessageMotion } from './motion-views';
import { feedback, interactionSound, withInteractionSound } from '../services/feedback';

// A short "Saved" message after a save, shown on the screen the user returns to.
// One message at a time; it hides by itself after a few seconds or when tapped. With Undo it stays a
// little longer, and one that must be read (a limit warning) stays until it is tapped.
// Hosted once in the root layout, above every screen.
const SHOW_MS = 3500, UNDO_MS = 6000;
// A new object per message, so showing the same text twice restarts the timer.
type Message = { text: string; at: number; /** A bold line under the text. say(): follows the hide switch. */ strong?: (hidden: boolean) => string; undo?: () => void; stay?: boolean };
let current: Message = { text: '', at: 0 };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(listener => listener());

// Shown only after a save is confirmed, so the success sound and vibration go with it.
export function showSavedMessage(text: string, more: Pick<Message, 'strong' | 'undo' | 'stay'> = {}) { current = { text, at: Date.now(), ...more }; emit(); feedback('success'); }
export function hideSavedMessage() { current = { text: '', at: Date.now() }; emit(); }
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const snapshot = () => current;

export function SavedToastHost() {
  const shown = useSyncExternalStore(subscribe, snapshot, snapshot);
  const text = shown.text, hidden = useMoneyHidden(), strong = shown.strong?.(hidden);
  const { colors: C } = useBulsaLook();
  const message = messageColors(C);
  const bottom = useMessageBottom();
  const { screenPadding } = useResponsive();
  useEffect(() => {
    if (!text || shown.stay) return;
    const timer = setTimeout(() => { if (current === shown) hideSavedMessage(); }, shown.undo ? UNDO_MS : SHOW_MS);
    return () => clearTimeout(timer);
  }, [shown, text]);
  return <View pointerEvents="box-none" style={{ position: 'absolute', left: screenPadding, right: screenPadding, bottom, alignItems: 'center' }}>
    {!!text && <MessageMotion key={shown.at}>
    <View style={{ maxWidth: 520, width: shown.undo ? '100%' : undefined, flexDirection: 'row', alignItems: 'center', borderRadius: 24, backgroundColor: message.face, boxShadow: FLOAT_SHADOW }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${text}${strong ? ` ${strong}` : ''} Dismiss.`} accessibilityLiveRegion="polite" onPress={withInteractionSound(hideSavedMessage, 'close')}
        style={{ flexGrow: shown.undo ? 1 : 0, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 16, paddingVertical: 10 }}>
        {!shown.undo && <BulsaSymbol name={strong ? Icons.info : Icons.check} size={18} tintColor={message.ink} accessible={false} />}
        <View style={{ flexShrink: 1 }}>
          <Text style={{ color: message.ink, fontSize: 14, lineHeight: 20, fontWeight: '500' }}>{text}</Text>
          {!!strong && <Text style={{ color: message.ink, fontSize: 14, lineHeight: 20, fontWeight: '700' }}>{strong}</Text>}
        </View>
      </Pressable>
      {shown.undo && <Pressable accessibilityRole="button" accessibilityLabel="Undo" onPress={() => { const { undo } = shown; hideSavedMessage(); undo?.(); interactionSound('undo'); }}
        style={({ pressed }) => ({ minWidth: 48, minHeight: 48, marginRight: 4, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
        <Text style={{ color: message.ink, fontSize: 14, lineHeight: 20, fontWeight: '700', textDecorationLine: 'underline' }}>Undo</Text>
      </Pressable>}
    </View>
    </MessageMotion>}
  </View>;
}
