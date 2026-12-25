import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { pocketLook } from '../constants/fabrics';
import { useBulsaLook, useBulsaTheme } from '../hooks/use-bulsa-theme';
import { FabricPanel } from './pocket';

/** The cloth the patches lie on: always the theme's own, whatever fabric the pocket has. */
export function usePanelLook() {
  const { dark, preferences } = useBulsaTheme();
  return pocketLook('theme', preferences.themeStyle, dark);
}

const RADIUS = 20;
export function PatchPanel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const look = usePanelLook(), { colors: C } = useBulsaLook();
  const [box, setBox] = useState({ width: 0, height: 0 });
  return <View onLayout={({ nativeEvent: { layout } }) => {
    const next = { width: Math.round(layout.width), height: Math.round(layout.height) };
    setBox(now => now.width === next.width && now.height === next.height ? now : next);
  }} style={[styles.panel, { backgroundColor: look.face, boxShadow: `0px 1px 2px ${C.shadow}, 0px 8px 16px -4px ${C.shadow}` }, style]}>
    {box.height > 0 && <FabricPanel width={box.width} height={box.height} radius={RADIUS} look={look} />}
    {children}
  </View>;
}
const styles = StyleSheet.create({ panel: { borderRadius: RADIUS, paddingVertical: 20, paddingHorizontal: 16 } });
