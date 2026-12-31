import { COMPACT_WIDTH, contentWidth, screenPadding } from '../lib/responsive';
import { useWindow } from './use-fit';

/** Current window size in the space of the app (see use-fit), the phone's font scale, and the screen-size values derived from them. */
export function useResponsive() {
  const { width, fontScale } = useWindow();
  const scale = fontScale || 1;
  return {
    width,
    fontScale: scale,
    compact: width < COMPACT_WIDTH,
    screenPadding: screenPadding(width),
    contentWidth: contentWidth(width),
  };
}
