import type { ThemeStyle } from '../lib/preferences';

// Each look's own font, for screen titles, section headings and money of 20 px or more. All other
// text stays the phone's font. The font files are in fonts.ts.
export type DisplayFont = 'FamiljenGrotesk' | 'Bitter' | 'FigtreePeso';
export const LOOK_FONTS: Record<ThemeStyle, DisplayFont> = { stitched: 'FamiljenGrotesk', denim: 'Bitter', capiz: 'FigtreePeso' };

/**
 * A title or amount in the look's font. The font file is already bold: a weight beside it makes
 * Android draw a second, fake bold. Without a loaded font, the phone's own bold font shows.
 */
export function displayText({ font }: { font?: DisplayFont }, fontSize: number, lineHeight?: number) {
  const size = lineHeight ? { fontSize, lineHeight } : { fontSize };
  return font ? { fontFamily: font, letterSpacing: -fontSize / 100, ...size } : { fontWeight: '700' as const, ...size };
}

/**
 * A section heading. From Android 14 large text grows the line less than the letters, which cut off
 * the bottoms of g, p and y, so large text (over 1.3) gets a taller line. Padding does not help there.
 */
export function headingText(look: { font?: DisplayFont }, fontScale: number) {
  return displayText(look, 20, fontScale > 1.3 ? 32 : 24);
}

/** Familjen Grotesk sits low in its line, so its titles and headings move up a little. Not for text on a shared baseline. */
export function liftHeading({ font }: { font?: DisplayFont }) {
  return font === 'FamiljenGrotesk' ? { position: 'relative' as const, top: -2 } : {};
}

/**
 * A space after the label of a button. Android can make a text a hair narrower than it draws it, and then
 * the last word wraps and is cut off. A space at the end is measured, but may hang over the edge.
 */
export const LABEL_ROOM = ' ';
