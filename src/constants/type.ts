import type { ThemeStyle } from '../lib/preferences';

// Each look's own font, for screen titles, section headings and money of 20 px or more. All other
// text stays the phone's font. The font files are in fonts.ts.
export type DisplayFont = 'FamiljenGrotesk' | 'Bitter';
export const LOOK_FONTS: Record<ThemeStyle, DisplayFont> = { stitched: 'FamiljenGrotesk', denim: 'Bitter' };

/**
 * A title or amount in the look's font. The font file is already bold: a weight beside it makes
 * Android draw a second, fake bold. Without a loaded font, the phone's own bold font shows.
 */
export function displayText({ font }: { font?: DisplayFont }, fontSize: number, lineHeight?: number) {
  const size = lineHeight ? { fontSize, lineHeight } : { fontSize };
  return font ? { fontFamily: font, letterSpacing: -fontSize / 100, ...size } : { fontWeight: '700' as const, ...size };
}

/** Familjen Grotesk sits low in its line, so its titles and headings move up a little. Not for text on a shared baseline. */
export function liftHeading({ font }: { font?: DisplayFont }) {
  return font === 'FamiljenGrotesk' ? { position: 'relative' as const, top: -2 } : {};
}
