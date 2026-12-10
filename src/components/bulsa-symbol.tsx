import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Platform, useWindowDimensions } from 'react-native';

/** Icon box size for a symbol of `size`: on Android it grows with the phone font setting (see BulsaSymbol). */
export function symbolBox(size: number, fontScale: number) {
  return Platform.OS === 'android' ? Math.ceil(size * Math.max(1, fontScale || 1)) : size;
}

/**
 * SymbolView that is never clipped. On Android, expo-symbols draws the icon as a font glyph, which
 * grows with the phone font setting while its frame stays `size`; this grows the frame to match.
 * iOS and web draw a fixed-size image, so nothing changes there.
 */
export function BulsaSymbol({ size = 24, style, ...props }: SymbolViewProps) {
  const { fontScale } = useWindowDimensions();
  const box = symbolBox(size, fontScale);
  return <SymbolView size={size} style={[{ width: box, height: box }, style]} {...props} />;
}
