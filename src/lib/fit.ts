// How large Bulsa is drawn. Every screen is designed for a phone of 411 dp wide; on another phone the
// whole app is drawn smaller or larger, so the same things fit beside each other.

export const APP_SIZES = ['auto', 'compact', 'comfortable'] as const;
export type AppSize = typeof APP_SIZES[number];

const DESIGN_WIDTH = 411;
/** At this scale the usual small text (14) is still 12 dp high. */
export const SMALLEST = 0.86;
const LARGEST = 1.1;
/** From here it is a tablet: the content stays in the middle at its own size. */
const TABLET_WIDTH = 600;
/** Large text in the phone's settings is a wish for larger things, so Auto never makes them smaller. */
const LARGE_TEXT = 1.3;

export function fitScale(windowWidth: number, fontScale = 1, size: AppSize = 'auto'): number {
  if (size === 'comfortable' || !(windowWidth > 0) || windowWidth >= TABLET_WIDTH) return 1;
  if (size === 'compact') return SMALLEST;
  const scale = Math.min(LARGEST, Math.max(SMALLEST, windowWidth / DESIGN_WIDTH));
  // 1 for the common 411 and 412: no transform at all there.
  return Math.abs(scale - 1) < 0.01 || (fontScale > LARGE_TEXT && scale < 1) ? 1 : scale;
}

/** The nearest scale at which the page is a whole number of pixels wide. Android draws no part of a pixel, so a row that fits exactly would lose its last item. */
export const wholePixels = (scale: number, windowWidth: number, density: number) => scale === 1 ? 1 : windowWidth * density / Math.round(windowWidth * density / scale);

/**
 * The box that fills the screen once it is drawn at this scale. Every scale has a width and a height: with flex at 1,
 * Yoga keeps the height of the size before, and what is pinned to the bottom ends below the screen.
 */
export const fitBox = (scale: number) => ({
  width: `${100 / scale}%`, height: `${100 / scale}%`, ...(scale !== 1 && { transformOrigin: 'top left', transform: [{ scale }] }),
} as const);

/** The size to give a text smaller than 14, so it is never drawn under 12 dp. */
export const readableText = (fontSize: number, scale: number) => scale < 1 ? Math.max(fontSize, Math.ceil(12 / scale * 10) / 10) : fontSize;
