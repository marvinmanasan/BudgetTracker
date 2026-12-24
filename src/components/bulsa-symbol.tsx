import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Platform, useWindowDimensions } from 'react-native';
import type { SymbolName } from '../lib/category-icons';
import { EmojiGlyph } from './emoji-glyph';

/** Icon box size for a symbol of `size`: on Android it grows with the phone font setting (see BulsaSymbol). */
export function symbolBox(size: number, fontScale: number) {
  return Platform.OS === 'android' ? Math.ceil(size * Math.max(1, fontScale || 1)) : size;
}

/**
 * SymbolView that is never clipped. On Android, expo-symbols draws the icon as a font glyph, which
 * grows with the phone font setting while its frame stays `size`; this grows the frame to match.
 * iOS and web draw a fixed-size image, so nothing changes there.
 */
// name also accepts the app's plain-string SymbolName (src/lib/category-icons.ts); those names are
// checked against expo-symbols' Android list in checks/category-icons.cjs.
export function BulsaSymbol({ size = 24, style, name, ...props }: Omit<SymbolViewProps, 'name'> & { name: SymbolViewProps['name'] | SymbolName }) {
  const { fontScale } = useWindowDimensions();
  const box = symbolBox(size, fontScale);
  if (typeof name === 'object' && 'emoji' in name && name.emoji) return <EmojiGlyph emoji={name.emoji} box={box} color={props.tintColor} style={style} />;
  return <SymbolView size={size} style={[{ width: box, height: box }, style]} name={name as SymbolViewProps['name']} {...props} />;
}
