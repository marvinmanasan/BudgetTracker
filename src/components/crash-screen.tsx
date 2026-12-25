import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { lastLook } from '@/constants/bulsa';

// Shown when a screen fails to draw. It asks no theme, data or shared component, because any
// of those may be what failed; it only takes the colors that were last on screen. Records are in SQLite, so a drawing error does not touch them.
export function CrashScreen({ retry }: { retry: () => void }) {
  const C = lastLook.colors;
  useEffect(() => { void SplashScreen.hideAsync().catch(() => {}); }, []);
  return <ScrollView style={{ flex: 1, backgroundColor: C.background }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24 }}>
    <View style={{ gap: 16 }}>
      <Text accessibilityRole="header" style={{ color: C.text, fontSize: 28, lineHeight: 36, fontWeight: '700' }}>Something Went Wrong</Text>
      <Text accessibilityLiveRegion="polite" style={{ color: C.text, fontSize: 16, lineHeight: 24 }}>Bulsa could not show this screen. Your saved records are still on this phone. Do not clear the app’s data or uninstall it.</Text>
      <Pressable accessibilityRole="button" onPress={retry} style={({ pressed }) => ({ minHeight: 52, borderRadius: 16, backgroundColor: C.primary, backgroundImage: `linear-gradient(${C.primaryTop}, ${C.primary})`, boxShadow: `inset 0px 1px 0px rgba(255,255,255,0.25), inset 0px -3px 0px rgba(0,0,0,0.2), 0px 2px 4px ${C.shadow}`, alignItems: 'center', justifyContent: 'center', padding: 14, opacity: pressed ? 0.75 : 1 })}>
        <Text style={{ color: C.onPrimary, fontSize: 16, fontWeight: '600' }}>Try Again</Text>
      </Pressable>
      <Text style={{ color: C.muted, fontSize: 14, lineHeight: 20 }}>If this keeps happening, close Bulsa and open it again.</Text>
    </View>
  </ScrollView>;
}
