import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import light from 'expo-symbols/androidWeights/light';
import { loadAsync, useFonts } from 'expo-font';
import type { ReactElement } from 'react';
import { Platform, Text, useWindowDimensions, View } from 'react-native';
import { FILLED_FONT, FILLED_SYMBOLS } from '../constants/filled-symbols';
import type { SymbolName } from '../lib/category-icons';
import { EmojiGlyph } from './emoji-glyph';

// Loaded from the first moment, behind the splash screen, so icons do not appear late.
// `async` for the APK build, see preloadEmojiFont.
void (async () => { try { await loadAsync({ ...FILLED_FONT, [light.name]: light.font }); } catch {} })();

// The thin strokes of the drawings.
const THIN: SymbolViewProps['weight'] = { ios: 'light', android: light };

/** The solid drawing of an icon, for the colored tiles. The box already follows the phone font setting. */
function FilledGlyph({ glyph, box, tintColor, style, outline }: { glyph: number; box: number; outline: ReactElement } & Pick<SymbolViewProps, 'tintColor' | 'style'>) {
  const [loaded, error] = useFonts(FILLED_FONT);
  if (error) return outline;
  return <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ width: box, height: box }, style]}>
    {loaded && <Text allowFontScaling={false} style={{ fontFamily: 'BulsaSymbolsFilled', fontSize: box, lineHeight: box, color: tintColor ?? undefined, includeFontPadding: false }}>{String.fromCharCode(glyph)}</Text>}
  </View>;
}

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
// filled: the solid drawing, where there is one (Android and web).
export function BulsaSymbol({ size = 24, style, name, filled = false, ...props }: Omit<SymbolViewProps, 'name'> & { name: SymbolViewProps['name'] | SymbolName; filled?: boolean }) {
  const { fontScale } = useWindowDimensions();
  const box = symbolBox(size, fontScale);
  if (typeof name === 'object' && 'emoji' in name && name.emoji) return <EmojiGlyph emoji={name.emoji} box={box} color={props.tintColor} style={style} />;
  const outline = <SymbolView size={size} style={[{ width: box, height: box }, style]} name={name as SymbolViewProps['name']} weight={THIN} {...props} />;
  const glyph = filled && Platform.OS !== 'ios' && typeof name === 'object' && name.android ? FILLED_SYMBOLS[name.android as string] : undefined;
  return glyph ? <FilledGlyph glyph={glyph} box={box} tintColor={props.tintColor} style={style} outline={outline} /> : outline;
}
