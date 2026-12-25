import { NotoEmoji_500Medium } from '@expo-google-fonts/noto-emoji/500Medium';
import { loadAsync, useFonts } from 'expo-font';
import { Text, View, type ColorValue, type StyleProp, type ViewStyle } from 'react-native';

// Google's one-color emoji font: it takes the text color, so any emoji matches Bulsa's icons.
const FONT = { NotoEmoji: NotoEmoji_500Medium };

/** Loads the font at app start, so category icons do not appear late. `async`, because the APK build also
 *  runs this on the computer, where loadAsync throws at once and `.catch` alone would come too late. */
export async function preloadEmojiFont() { try { await loadAsync(FONT); } catch {} }

/** An emoji drawn as a one-color icon, centered in a square of `box`. */
export function EmojiGlyph({ emoji, box, color, style }: { emoji: string; box: number; color?: ColorValue | null; style?: StyleProp<ViewStyle> }) {
  const [loaded, error] = useFonts(FONT);
  // The font's glyphs are 1.27 em wide, so 0.75 keeps them inside the box. The box already follows
  // the phone font setting, so the text must not grow again.
  return <View style={[{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }, style]} accessible={false}
    accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {/* U+FE0F asks the phone for its own color emoji, so it is left out. If the font fails, the phone's emoji shows. */}
    {(loaded || error) && <Text allowFontScaling={false} style={{ fontFamily: loaded ? 'NotoEmoji' : undefined, color: color ?? undefined,
      fontSize: Math.round(box * 0.75), lineHeight: box, textAlign: 'center', includeFontPadding: false }}>{emoji.replace(/\ufe0f/g, '')}</Text>}
  </View>;
}
